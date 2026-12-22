import { issueGraphLimits } from '../../../../../contracts/repository-public.api.ts'
import { FieldPath, FieldValue } from 'firebase-admin/firestore'
import type { DocumentSnapshot, Firestore, Transaction } from 'firebase-admin/firestore'
import {
  queryDocumentPages,
  queryDocuments,
  readSnapshots,
} from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-query-documents.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type {
  IssueSource,
  ReadVisibleIssueSources,
  ReadableIssueSource,
  RepositoryAccessTarget,
} from '../../../../../contracts/repository-public.api.ts'
import {
  canLinkRepository,
  changeFieldDefinition,
  changeProjectLifecycle,
  changeProjectVisibility,
  defaultStatusField,
  initialFieldValues,
  mayDefineProjectField,
  planFieldBatch,
  planItemEdit,
  planProjectView,
  replaysDraftCreation,
  replaysFieldCreation,
  reviseDraft,
  sharesProjectOwner,
  validProjectField,
  viewUsesField,
} from '../../../../../contracts/project-persistence.api.ts'
import type {
  ApplyDraftConversion,
  Conversion,
  CreateDraft,
  DraftWriter,
  FieldWriter,
  ManageIssueItems,
  ProjectFieldDefinition,
  ProjectListEntry,
  ProjectListSelection,
  ProjectViewSummary,
  ResolveProjectItems,
  SetItemArchived,
  SetVisibility,
  StoredProjectItem,
  StoredView,
  ViewWriter,
  WriteRepositoryLink,
} from '../../../../../contracts/project-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { projectRepositoryLinks } from './project-repository-links.server.ts'

type RepositorySummaryReader = (
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
) => Promise<{ ownerId: string; name: string; features?: { projects?: boolean } } | undefined>

type ProjectSources = {
  applyDraftConversion: ApplyDraftConversion
  resolveProjectItems: ResolveProjectItems
  readRepositorySummary: RepositorySummaryReader
  readVisibleIssueSources: ReadVisibleIssueSources<TransactionScope>
  readVisibleIssueSource: (
    scope: TransactionScope,
    id: string,
    subject: string,
  ) => Promise<ReadableIssueSource | undefined>
  readIssueSource: (scope: TransactionScope, id: string) => Promise<IssueSource | undefined>
  createRepositoryIssue: (
    scope: TransactionScope,
    target: RepositoryAccessTarget,
    id: string,
    title: string,
    body?: string,
  ) => Promise<boolean>
  matchesResourceOwnerSnapshot: (
    scope: TransactionScope,
    ownerId: string,
    version?: number,
  ) => Promise<boolean>
  readResourceOwnerAccess: (
    subject: string,
    ownerId: string,
    scope?: TransactionScope,
  ) => Promise<{ ownerId: string; ownerVersion: number | null; canManage: boolean } | undefined>
}

type ProjectDocument = Pick<
  ProjectListEntry,
  'number' | 'title' | 'visibility' | 'lifecycle' | 'createdBy'
> & {
  ownerId: string
}
type Scope = { ownerId: string; ownerVersion: number | null }

/** A field definition cannot be reused under another document key. */
function storedField(doc: DocumentSnapshot) {
  const field = doc.data() as ProjectFieldDefinition | undefined
  return field?.id === doc.id ? field : undefined
}

function fieldRows(docs: ReadonlyArray<DocumentSnapshot>) {
  return docs.map(storedField).filter((field) => field !== undefined)
}

/** Read the Project owner and incarnation in the binding operation's attempt. */
export async function readProjectBindingScope(scope: TransactionScope, id: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const projects = db.collection('projects')
  const snapshot = await transaction.get(projects.doc(id))
  const ownerId: unknown = snapshot.get('ownerId')
  if (typeof ownerId !== 'string' || !snapshot.createTime) return undefined
  const { seconds, nanoseconds } = snapshot.createTime
  return {
    ownerId,
    title: String(snapshot.get('title') ?? id),
    incarnation: [seconds, nanoseconds].join('.'),
  }
}

/** Check ownership in the same attempt as account removal. */
export async function hasOwnedProjects(scope: TransactionScope, ownerId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const projects = db.collection('projects')
  return !(await transaction.get(projects.where('ownerId', '==', ownerId).limit(1))).empty
}

/** Read the three source records in one request. Status is only needed after source authorization. */
export function projectDeadlineSource(scope: TransactionScope, projectId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const project = db.collection('projects').doc(projectId)
  return {
    async facts(itemId: string, fieldId: string) {
      const [snapshot, item, field] = await readSnapshots(transaction, [
        project,
        project.collection('items').doc(itemId),
        project.collection('fields').doc(fieldId),
      ])
      const time = snapshot.createTime
      return {
        project: snapshot.data() as ProjectDocument | undefined,
        created: time && { seconds: time.seconds, nanoseconds: time.nanoseconds },
        item: item.data() as StoredProjectItem | undefined,
        field: storedField(field),
      }
    },
    async status() {
      const doc = await transaction.get(project.collection('fields').doc('status'))
      return storedField(doc)
    },
  }
}

/** The move receipt and destination use the original transaction, including retries. */
export function projectTaskDestination(scope: TransactionScope) {
  const { db, transaction } = firestoreTransaction(scope)
  const projects = db.collection('projects')
  return {
    async project(id: string) {
      return (await transaction.get(projects.doc(id))).data() as ProjectDocument | undefined
    },
    itemId: (owner: string, taskId: string) =>
      stableTupleKey(['personal-task-draft', owner, taskId]),
    async item(projectId: string, itemId: string) {
      return (
        await transaction.get(projects.doc(projectId).collection('items').doc(itemId))
      ).data() as StoredProjectItem | undefined
    },
    async fields(projectId: string) {
      return fieldRows(
        await queryDocuments(transaction, projects.doc(projectId).collection('fields')),
      )
    },
    create(
      projectId: string,
      itemId: string,
      draft: Extract<StoredProjectItem, { kind: 'draft' }>,
    ) {
      firestoreTransaction(scope).transaction.create(
        projects.doc(projectId).collection('items').doc(itemId),
        draft,
      )
    },
  }
}

/** Project owns its items and views; source Issue creation and authorization are injected. */
export function firestoreProjects(sources: ProjectSources, db: Firestore) {
  const {
    applyDraftConversion,
    resolveProjectItems,
    readRepositorySummary,
    readVisibleIssueSource,
    readVisibleIssueSources,
    readIssueSource,
    createRepositoryIssue,
    matchesResourceOwnerSnapshot,
    readResourceOwnerAccess,
  } = sources
  const projects = db.collection('projects')
  const receipts = db.collection('projectCreationReceipts')
  const numbers = db.collection('projectNumbers')
  const links = projectRepositoryLinks(db)

  async function commitItemEdit(
    transaction: Transaction,
    scope: TransactionScope,
    subject: string,
    snapshot: DocumentSnapshot,
    edit: Parameters<typeof planItemEdit>[1],
  ) {
    const plan = planItemEdit(snapshot.data() as StoredProjectItem | undefined, edit)
    if (!plan) return false
    if (plan.issueId !== undefined && !(await readVisibleIssueSource(scope, plan.issueId, subject)))
      return false
    if (plan.patch)
      transaction.update(
        snapshot.ref,
        'archived' in edit
          ? {
              ...plan.patch,
              ...(Boolean(snapshot.get('archived')) !== edit.archived && {
                archivedAt: edit.archived ? FieldValue.serverTimestamp() : FieldValue.delete(),
              }),
            }
          : plan.patch,
      )
    return true
  }

  function change<T>(
    {
      ownerId,
      ownerVersion,
      projectNumber,
    }: { ownerId: string; ownerVersion?: number | null; projectNumber?: number },
    id: string,
    write: (
      transaction: Transaction,
      atomic: TransactionScope,
      project: ProjectDocument,
    ) => Promise<T>,
  ) {
    return runFirestoreTransaction(db, async (transaction, atomic) => {
      const project = (await transaction.get(projects.doc(id))).data() as
        | ProjectDocument
        | undefined
      if (
        !project ||
        project.ownerId !== ownerId ||
        (projectNumber !== undefined && project.number !== projectNumber) ||
        !(await matchesResourceOwnerSnapshot(atomic, ownerId, ownerVersion ?? undefined))
      )
        return false as const
      return write(transaction, atomic, project)
    })
  }

  function create(
    ownerId: string,
    id: string,
    title: string,
    ownerVersion?: number,
    createdBy?: string,
  ) {
    const receipt = receipts.doc(id)
    const counter = numbers.doc(ownerId)
    return runFirestoreTransaction(db, async (transaction, atomic) => {
      if (!(await matchesResourceOwnerSnapshot(atomic, ownerId, ownerVersion))) return undefined
      const [recorded, numbered] = await readSnapshots(transaction, [receipt, counter])
      if (recorded.exists)
        return recorded.get('ownerId') === ownerId && recorded.get('title') === title
          ? { id, number: Number(recorded.get('number')), title }
          : undefined
      const number = Number(numbered.get('last') ?? 0) + 1
      transaction.create(projects.doc(id), {
        ownerId,
        number,
        title,
        ...(createdBy && { createdBy }),
      } satisfies ProjectDocument)
      const status = defaultStatusField()
      transaction.create(projects.doc(id).collection('fields').doc(status.id), status)
      transaction.create(receipt, { ownerId, number, title })
      transaction.set(counter, { last: number })
      return { id, number, title }
    })
  }

  return {
    async read(this: void, id: string) {
      return (await projects.doc(id).get()).data() as ProjectDocument | undefined
    },
    async findByOwnerAndNumber(ownerId: string, number: number) {
      const result = await projects
        .where('ownerId', '==', ownerId)
        .where('number', '==', number)
        .limit(1)
        .get()
      return result.docs[0]?.data() as ProjectDocument | undefined
    },
    async summaries(ownerId: string, subject: string, page?: { after?: string; limit: number }) {
      return runFirestoreTransaction(
        db,
        async (transaction, scope) => {
          const access = await readResourceOwnerAccess(subject, ownerId, scope)
          if (!access) return []
          const query = projects.where('ownerId', '==', ownerId).select('title', 'number')
          const ordered = page && query.orderBy(FieldPath.documentId()).limit(page.limit)
          const docs = ordered
            ? (
                await transaction.get(
                  page.after === undefined ? ordered : ordered.startAfter(page.after),
                )
              ).docs
            : await queryDocuments(transaction, query)
          return docs.map((doc) => ({
            id: doc.id,
            ownerId,
            title: String(doc.get('title')),
            number: Number(doc.get('number')),
          }))
        },
        { readOnly: true },
      )
    },
    async list(
      this: void,
      ownerId: string,
      subject: string,
      ownerVersion?: number,
      { projectNumber, summaryOnly, graph }: ProjectListSelection = {},
    ) {
      return runFirestoreTransaction(
        db,
        async (transaction, atomic) => {
          if (
            ownerId !== subject &&
            (ownerVersion === undefined ||
              !(await matchesResourceOwnerSnapshot(atomic, ownerId, ownerVersion)))
          )
            return []
          const owned = projects.where('ownerId', '==', ownerId)
          const found =
            projectNumber === undefined
              ? await queryDocuments(transaction, owned)
              : (await transaction.get(owned.where('number', '==', projectNumber).limit(1))).docs
          const entries: Array<ProjectListEntry> = []
          for (const doc of found.sort(
            (a, b) => Number(a.get('number')) - Number(b.get('number')),
          )) {
            const { ownerId: _, ...project } = doc.data() as ProjectDocument
            const entry = {
              ...project,
              createdAt: doc.createTime.toMillis(),
              updatedAt: doc.updateTime.toMillis(),
              id: doc.id,
            }
            if (summaryOnly) {
              entries.push({ ...entry, items: [], repositories: [] })
              continue
            }
            const [viewDocs, fieldDocs, repositoryLinks] = await Promise.all([
              queryDocuments(transaction, doc.ref.collection('views')),
              queryDocuments(transaction, doc.ref.collection('fields')),
              queryDocuments(transaction, links.where('projectId', '==', doc.id)),
            ])
            const fields = fieldRows(fieldDocs).flatMap((field) => {
              const { retired, retiredOptionIds: _retiredOptions, ...definition } = field
              return retired ? [] : [definition]
            })
            const views: Array<ProjectViewSummary> = viewDocs.flatMap((view) => {
              const { retired, ...inputFields } = view.data() as Omit<ProjectViewSummary, 'id'> & {
                retired?: boolean
              }
              return retired ? [] : [{ id: view.id, ...inputFields }]
            })
            const repositories: ProjectListEntry['repositories'] = []
            for (const link of repositoryLinks) {
              const id = String(link.get('repositoryId'))
              const repository = await readRepositorySummary(atomic, id, subject)
              if (repository && sharesProjectOwner(ownerId, repository))
                repositories.push({ id, name: repository.name })
            }
            async function* pages() {
              for await (const docs of queryDocumentPages(
                transaction,
                doc.ref.collection('items'),
              )) {
                yield docs.map((row) => ({
                  id: row.id,
                  createdAt: row.createTime.toMillis(),
                  updatedAt: row.updateTime.toMillis(),
                  archivedAt: row.get('archivedAt')?.toMillis(),
                  item: row.data() as StoredProjectItem,
                }))
              }
            }
            const { items, archivedItems } = await resolveProjectItems(pages(), fields, graph, {
              graphLimit: issueGraphLimits.issues,
              visible: (ids, projection) =>
                readVisibleIssueSources(atomic, ids, subject, projection),
            })
            entries.push({
              ...entry,
              items,
              repositories,
              ...(archivedItems.length > 0 && { archivedItems }),
              ...(views.length > 0 && { views }),
              ...(fields.length > 0 && { fields }),
            })
          }
          return entries
        },
        { readOnly: true },
      )
    },
    createForRequest(
      this: void,
      owner: { id: string; version?: number },
      title: string,
      receipt: ReadonlyArray<string>,
    ) {
      return create(owner.id, stableTupleKey(receipt), title, owner.version, receipt[0])
    },
    create,
    rename(this: void, ownerId: string, id: string, title: string, ownerVersion?: number) {
      return change({ ownerId, ownerVersion }, id, (transaction) =>
        Promise.try(() => {
          transaction.update(projects.doc(id), { title })
          return true
        }),
      )
    },
    setClosed(
      this: void,
      ownerId: string,
      id: string,
      closed: boolean,
      version: number,
      ownerVersion?: number,
    ) {
      return change({ ownerId, ownerVersion }, id, (transaction, _atomic, project) =>
        Promise.try(() => {
          const lifecycle = changeProjectLifecycle(project.lifecycle, closed, version)
          if (!lifecycle) return false
          transaction.update(projects.doc(id), {
            lifecycle: {
              closed: lifecycle.closed,
              version: lifecycle.version,
              ...(lifecycle.closed && { closedAt: Date.now() }),
            },
          })
          return true
        }),
      )
    },
    remove(this: void, ownerId: string, id: string, ownerVersion?: number) {
      return change({ ownerId, ownerVersion }, id, async (transaction) => {
        const ref = projects.doc(id)
        const children = await Promise.all([
          transaction.get(ref.collection('items')),
          transaction.get(ref.collection('views')),
          transaction.get(ref.collection('fields')),
          transaction.get(ref.collection('issueLinks')),
          transaction.get(ref.collection('draftReceipts')),
          transaction.get(links.where('projectId', '==', id)),
        ])
        for (const result of children)
          for (const document of result.docs) transaction.delete(document.ref)
        transaction.delete(ref)
        return true
      })
    },
    createDraft(subject: string, scope: Scope): CreateDraft {
      return async ({ projectId, title, requestId }) => {
        const id = stableTupleKey([subject, projectId, requestId])
        const project = projects.doc(projectId)
        const reference = project.collection('items').doc(id)
        const receipt = project.collection('draftReceipts').doc(id)
        const created = await change(scope, projectId, async (transaction) => {
          const current = await transaction.get(receipt)
          if (current.exists) {
            const item = (await transaction.get(reference)).data() as StoredProjectItem | undefined
            return replaysDraftCreation(current.get('title'), title, item)
          }
          const fieldValues = initialFieldValues(
            fieldRows(await queryDocuments(transaction, project.collection('fields'))),
          )
          transaction.create(reference, {
            kind: 'draft',
            title,
            ...(fieldValues.length && { fieldValues }),
          } satisfies StoredProjectItem)
          transaction.create(receipt, { title })
          return true
        })
        return created ? id : undefined
      }
    },
    writeDraft(scope: Scope): DraftWriter {
      return (command) =>
        change(scope, command.projectId, async (transaction) => {
          const ref = projects.doc(command.projectId).collection('items').doc(command.itemId)
          const item = (await transaction.get(ref)).data() as StoredProjectItem | undefined
          const next = reviseDraft(item, command)
          if (!next) return false
          if (next === item) return true
          if (next.deleted) transaction.set(ref, next)
          else
            transaction.update(ref, {
              title: next.title,
              body: next.body,
              contentVersion: next.contentVersion,
            })
          return true
        })
    },
    convertDraft(
      this: void,
      subject: string,
      projectScope: Scope,
      repositoryScope: Scope,
    ): Conversion {
      return ({ projectId, itemId, repositoryId }) =>
        change(projectScope, projectId, async (transaction, atomic) => {
          const project = projects.doc(projectId)
          const reference = project.collection('items').doc(itemId)
          const item = (await transaction.get(reference)).data() as StoredProjectItem | undefined
          const scope = { ...repositoryScope, repositoryId, subject }
          const issueId = stableTupleKey(['project-draft', projectId, itemId])
          const link = project.collection('issueLinks').doc(issueId)
          return applyDraftConversion(item, issueId, scope, {
            repository: () => readRepositorySummary(atomic, repositoryId, subject),
            issue: () => readIssueSource(atomic, issueId),
            linked: async () => (await transaction.get(link)).exists,
            create: (title, body) => createRepositoryIssue(atomic, scope, issueId, title, body),
            attach(next) {
              transaction.set(reference, next)
              transaction.create(link, { itemId })
            },
          })
        })
    },
    writeField(subject: string, scope: Scope): FieldWriter {
      return (command) =>
        change(
          command.action === 'patchValues'
            ? { ...scope, projectNumber: command.projectNumber }
            : scope,
          command.projectId,
          async (transaction, atomic) => {
            const project = projects.doc(command.projectId)
            const fields = project.collection('fields')
            const definitions = async () =>
              (await queryDocuments(transaction, fields)).map((doc) => ({
                id: doc.id,
                name: String(doc.get('name')),
                retired: doc.get('retired'),
                role: doc.get('role'),
              }))
            if (command.action === 'create') {
              if (!validProjectField(command.field)) return false
              const reference = fields.doc(command.field.id)
              const existing = (await transaction.get(reference)).data() as
                | ProjectFieldDefinition
                | undefined
              if (existing) return replaysFieldCreation(existing, command.field)
              if (!mayDefineProjectField(await definitions(), command.field)) return false
              transaction.create(reference, { ...command.field, version: 1 })
              return true
            }
            if (command.action === 'update' || command.action === 'delete') {
              const reference = fields.doc(command.fieldId)
              const current = storedField(await transaction.get(reference))
              if (!current) return false
              const next = changeFieldDefinition(current, command)
              if (!next) return false
              if (next === current) return true
              if (command.action === 'delete') {
                const views = await queryDocuments(transaction, project.collection('views'))
                if (views.some((view) => viewUsesField(view.data() as StoredView, command.fieldId)))
                  return false
              }
              if (
                command.action === 'update' &&
                !mayDefineProjectField(await definitions(), next, command.fieldId)
              )
                return false
              transaction.set(reference, next)
              return true
            }
            const itemRef = project.collection('items').doc(command.itemId)
            if (command.action === 'patchValues') {
              if (command.ownerId !== scope.ownerId) return false
              const [snapshot, ...fieldSnapshots] = await readSnapshots(transaction, [
                itemRef,
                ...command.changes.map((x) => fields.doc(x.fieldId)),
              ])
              const item = snapshot.data() as StoredProjectItem | undefined
              const plan = planFieldBatch(
                item,
                command.changes.map((x, i) => ({ ...x, field: storedField(fieldSnapshots[i]) })),
              )
              if (
                !plan ||
                (plan.kind === 'issue' &&
                  !(await readVisibleIssueSource(atomic, plan.issueId, subject)))
              )
                return false
              if (plan !== item) transaction.update(itemRef, { fieldValues: plan.fieldValues })
              return true
            }
            const [fieldSnapshot, itemSnapshot] = await readSnapshots(transaction, [
              fields.doc(command.fieldId),
              itemRef,
            ])
            return commitItemEdit(transaction, atomic, subject, itemSnapshot, {
              field: storedField(fieldSnapshot),
              fieldId: command.fieldId,
              value: command.value,
              expectedVersion: command.expectedVersion,
            })
          },
        )
    },
    writeView(scope: Scope): ViewWriter {
      return (command) =>
        change(scope, command.projectId, async (transaction) => {
          const reference = projects.doc(command.projectId).collection('views').doc(command.viewId)
          const current = (await transaction.get(reference)).data() as StoredView | undefined
          const plan = planProjectView(current, command)
          if (!plan) return false
          for (const { id, kinds } of plan.fields) {
            const doc = await transaction.get(
              projects.doc(command.projectId).collection('fields').doc(id),
            )
            const field = storedField(doc)
            if (!field || field.retired || !kinds.includes(field.kind)) return false
          }
          if (plan.action === 'create') transaction.create(reference, plan.data)
          else if (plan.action !== 'replay') transaction.update(reference, plan.data)
          return true
        })
    },
    writeItemArchive(subject: string, scope: Scope): SetItemArchived {
      return ({ projectId, itemId, archived }) =>
        change(scope, projectId, async (transaction, atomic) => {
          const reference = projects.doc(projectId).collection('items').doc(itemId)
          return commitItemEdit(transaction, atomic, subject, await transaction.get(reference), {
            archived,
          })
        })
    },
    writeRepositoryLink(this: void, subject: string, scope: Scope): WriteRepositoryLink {
      return ({ projectId, repositoryId, action }) =>
        change(scope, projectId, async (transaction, atomic) => {
          const repository = await readRepositorySummary(atomic, repositoryId, subject)
          if (!canLinkRepository(scope.ownerId, repository, action)) return false
          const reference = links.doc(stableTupleKey([projectId, repositoryId]))
          if (action === 'link') transaction.set(reference, { projectId, repositoryId })
          else {
            if (!(await transaction.get(reference)).exists) return false
            transaction.delete(reference)
          }
          return true
        })
    },
    issueItems(this: void, projectId: string, subject: string, scope: Scope): ManageIssueItems {
      const project = projects.doc(projectId)
      const items = project.collection('items')
      const issueLinks = project.collection('issueLinks')
      return {
        async add(issueId) {
          const result = await change(scope, projectId, async (transaction, atomic) => {
            const source = await readVisibleIssueSource(atomic, issueId, subject)
            if (!source) return null
            const link = issueLinks.doc(issueId)
            const linked = (await transaction.get(link)).get('itemId')
            if (typeof linked === 'string') return linked
            const item = items.doc()
            const fieldValues = initialFieldValues(
              fieldRows(await queryDocuments(transaction, project.collection('fields'))),
            )
            transaction.create(item, {
              kind: 'issue',
              issueId,
              ...(fieldValues.length && { fieldValues }),
            } satisfies StoredProjectItem)
            transaction.create(link, { itemId: item.id })
            return item.id
          })
          return result === false ? undefined : result
        },
        remove(itemId) {
          return change(scope, projectId, async (transaction) => {
            const item = items.doc(itemId)
            const current = (await transaction.get(item)).data() as StoredProjectItem | undefined
            if (current?.kind !== 'issue') return false
            transaction.delete(issueLinks.doc(current.issueId))
            transaction.delete(item)
            return true
          })
        },
      }
    },
    setVisibility: ((input, ownerVersion) =>
      change({ ownerId: input.ownerId, ownerVersion }, input.id, (transaction, _atomic, project) =>
        Promise.try(() => {
          const visibility = changeProjectVisibility(
            project.visibility,
            input.visible,
            input.version,
          )
          if (!visibility) return false
          if (visibility !== project.visibility)
            transaction.update(projects.doc(input.id), { visibility })
          return true
        }),
      )) satisfies SetVisibility,
  }
}

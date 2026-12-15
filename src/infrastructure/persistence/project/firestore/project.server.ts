import { FieldValue as Clock } from 'firebase-admin/firestore'
import { readSnapshots } from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  ReadableIssueSource,
  IssueSource,
  RepositoryAccessTarget,
} from '../../../../contexts/repository/contracts/index.ts'
type RepositorySummaryReader = (
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
) => Promise<{ ownerId: string; name: string } | undefined>
type VisibleIssues = (
  scope: TransactionScope,
  input: readonly string[] | { byRepository: ReadonlyMap<string, readonly string[]> },
  subject: string,
  includeMilestones?: boolean,
) => Promise<ReadonlyMap<string, ReadableIssueSource>>

type ProjectSources = {
  readRepositorySummary: RepositorySummaryReader
  readVisibleIssueSources: VisibleIssues
  readVisibleIssueSource(
    scope: TransactionScope,
    id: string,
    subject: string,
  ): Promise<ReadableIssueSource | undefined>
  readIssueSource(scope: TransactionScope, id: string): Promise<IssueSource | undefined>
  createRepositoryIssue(
    scope: TransactionScope,
    target: RepositoryAccessTarget,
    id: string,
    title: string,
    body?: string,
  ): Promise<boolean>
  matchesResourceOwnerSnapshot(
    scope: TransactionScope,
    ownerId: string,
    version?: number,
  ): Promise<boolean>
  readResourceOwnerAccess(
    subject: string,
    ownerId: string,
    scope?: TransactionScope,
  ): Promise<{ ownerId: string; ownerVersion: number | null; canManage: boolean } | undefined>
}

import {
  queryDocumentPages,
  queryDocuments,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/query-documents.server.ts'
import {
  canLinkRepository,
  changeFieldDefinition,
  defaultStatusField,
  taskDraftFields,
  initialFieldValues,
  projectFieldValues,
  sameFieldOption,
  validFieldValue,
  validProjectField,
} from '../../../../contexts/project/contracts/persistence.ts'
import type {
  FieldWriter,
  PreparePersonalTaskDraft,
  ProjectFieldDefinition,
  ProjectFieldValue,
} from '../../../../contexts/project/contracts/persistence.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { projectRepositoryLinks } from '../../../../infrastructure/persistence/project/firestore/repository-links.server.ts'
import { FieldPath, type Firestore, type Transaction } from 'firebase-admin/firestore'
import type { ProjectListEntry } from '../../../../contexts/project/contracts/persistence.ts'
import type { ProjectItem } from '../../../../contexts/project/contracts/persistence.ts'
import type { ProjectViewSummary } from '../../../../contexts/project/contracts/persistence.ts'
import type { DraftWriter } from '../../../../contexts/project/contracts/persistence.ts'
import type { CreateDraft } from '../../../../contexts/project/contracts/persistence.ts'
import type { Conversion } from '../../../../contexts/project/contracts/persistence.ts'
import type { ManageIssueItems } from '../../../../contexts/project/contracts/persistence.ts'
import type { ViewWriter } from '../../../../contexts/project/contracts/persistence.ts'
import type { WriteRepositoryLink } from '../../../../contexts/project/contracts/persistence.ts'
import type { SetItemArchived } from '../../../../contexts/project/contracts/persistence.ts'
import type { SetVisibility } from '../../../../contexts/project/contracts/persistence.ts'

type ProjectDocument = Pick<ProjectListEntry, 'number' | 'title' | 'visibility' | 'lifecycle'> & {
  ownerId: string
}
type ProjectItemDocument = (
  | {
      kind: 'draft'
      title: string
      body?: string
      contentVersion?: number
      deleted?: true
      archived?: boolean
    }
  | { kind: 'issue'; issueId: string; archived?: boolean }
) & { fieldValues?: ProjectFieldValue[] }
type Scope = { ownerId: string; ownerVersion: number | null }

/** Project owns its items and views; source Issue creation and authorization are injected. */
export function firestoreProjects(sources: ProjectSources, db: Firestore) {
  const {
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

  function matchesOwnerSnapshot(transaction: Transaction, ownerId: string, version?: number) {
    return withFirestoreTransactionScope(db, transaction, (scope) =>
      matchesResourceOwnerSnapshot(scope, ownerId, version),
    )
  }

  async function read(id: string, transaction?: Transaction) {
    const ref = projects.doc(id)
    const snapshot = transaction ? await transaction.get(ref) : await ref.get()
    return snapshot.data() as ProjectDocument | undefined
  }

  function change<T>(
    ownerId: string,
    id: string,
    version: number | undefined,
    write: (transaction: Transaction, project: ProjectDocument) => Promise<T>,
  ) {
    return runFirestoreTransaction(db, async (transaction) => {
      const project = await read(id, transaction)
      if (
        !project ||
        project.ownerId !== ownerId ||
        !(await matchesOwnerSnapshot(transaction, ownerId, version))
      )
        return false as const
      return write(transaction, project)
    })
  }

  return {
    read,
    async bindingScope(transaction: Transaction, id: string) {
      const snapshot = await transaction.get(projects.doc(id))
      const ownerId: unknown = snapshot.get('ownerId')
      if (typeof ownerId !== 'string' || !snapshot.createTime) return undefined
      const { seconds, nanoseconds } = snapshot.createTime
      return { ownerId, incarnation: [seconds, nanoseconds].join('.') }
    },
    /** Resolve a current date Field Value without disclosing a revoked included Issue. */
    async readDateDeadline(
      transaction: Transaction,
      scope: TransactionScope,
      subject: string,
      projectId: string,
      itemId: string,
      fieldId: string,
    ) {
      const ref = projects.doc(projectId)
      const [snapshot, itemDoc, fieldDoc] = await readSnapshots(transaction, [
        ref,
        ref.collection('items').doc(itemId),
        ref.collection('fields').doc(fieldId),
      ])
      const project = snapshot.data() as ProjectDocument | undefined
      const item = itemDoc.data() as ProjectItemDocument | undefined
      const field = fieldDoc.data() as ProjectFieldDefinition | undefined
      if (
        !project ||
        !snapshot.createTime ||
        project.lifecycle?.closed ||
        !item ||
        item.archived ||
        (item.kind === 'draft' && item.deleted) ||
        !field ||
        field.retired ||
        field.kind !== 'date'
      )
        return
      if (!(await readResourceOwnerAccess(subject, project.ownerId, scope))) return
      const dueOn = item.fieldValues?.find((value) => value.fieldId === fieldId)?.value
      if (typeof dueOn !== 'string' || !validFieldValue(field, dueOn)) return
      let title: string
      if (item.kind === 'draft') title = item.title
      else {
        const source = await readVisibleIssueSource(scope, item.issueId, subject)
        if (!source || source.closeReason !== null) return
        title = source.title
      }
      // Only the initial built-in Done identity is completion; custom labels are not interpreted.
      const statusDoc = await transaction.get(ref.collection('fields').doc('status'))
      const status = statusDoc.data() as ProjectFieldDefinition | undefined
      if (
        status?.role === 'status' &&
        !status.retired &&
        status.options.some((option) => option.id === 'done') &&
        item.fieldValues?.some((value) => value.fieldId === 'status' && value.value === 'done')
      )
        return
      const { seconds, nanoseconds } = snapshot.createTime
      return {
        identity: JSON.stringify([project.ownerId, seconds, nanoseconds]),
        ownerId: project.ownerId,
        title: title + ' · ' + field.name,
        dueOn,
        number: project.number,
      }
    },
    async hasOwnedProjects(transaction: Transaction, ownerId: string) {
      return !(await transaction.get(projects.where('ownerId', '==', ownerId).limit(1))).empty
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
        async (transaction) => {
          const access = await withFirestoreTransactionScope(db, transaction, (scope) =>
            readResourceOwnerAccess(subject, ownerId, scope),
          )
          if (!access) return []
          const query = projects.where('ownerId', '==', ownerId).select('title', 'number')
          const ordered = page && query.orderBy(FieldPath.documentId()).limit(page.limit)
          const docs = ordered
            ? (
                await transaction.get(
                  page?.after === undefined ? ordered : ordered.startAfter(page.after),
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
      ownerId: string,
      subject: string,
      ownerVersion?: number,
      { projectNumber, summaryOnly }: { projectNumber?: number; summaryOnly?: true } = {},
    ) {
      return runFirestoreTransaction(
        db,
        async (transaction) => {
          if (
            ownerId !== subject &&
            (ownerVersion === undefined ||
              !(await matchesOwnerSnapshot(transaction, ownerId, ownerVersion)))
          )
            return []
          const owned = projects.where('ownerId', '==', ownerId)
          const found =
            projectNumber === undefined
              ? await queryDocuments(transaction, owned)
              : (await transaction.get(owned.where('number', '==', projectNumber).limit(1))).docs
          const entries: ProjectListEntry[] = []
          for (const doc of found.sort(
            (a, b) => Number(a.get('number')) - Number(b.get('number')),
          )) {
            const { ownerId: _, ...project } = doc.data() as ProjectDocument
            const entry = { ...project, updatedAt: doc.updateTime.toMillis(), id: doc.id }
            if (summaryOnly) {
              entries.push({ ...entry, items: [], repositories: [] })
              continue
            }
            const [viewDocs, fieldDocs, repositoryLinks] = await Promise.all([
              queryDocuments(transaction, doc.ref.collection('views')),
              queryDocuments(transaction, doc.ref.collection('fields')),
              queryDocuments(transaction, links.where('projectId', '==', doc.id)),
            ])
            const fields = fieldDocs.flatMap((field) => {
              const {
                retired,
                retiredOptionIds: _,
                ...definition
              } = field.data() as ProjectFieldDefinition
              return retired ? [] : [definition]
            })
            const views: ProjectViewSummary[] = viewDocs.flatMap((view) => {
              const { retired, ...fields } = view.data() as Omit<ProjectViewSummary, 'id'> & {
                retired?: boolean
              }
              return retired ? [] : [{ id: view.id, ...fields }]
            })
            const repositories: ProjectListEntry['repositories'] = []
            for (const link of repositoryLinks) {
              const id = String(link.get('repositoryId'))
              const repository = await withFirestoreTransactionScope(db, transaction, (atomic) =>
                readRepositorySummary(atomic, id, subject),
              )
              if (repository?.ownerId === ownerId) repositories.push({ id, name: repository.name })
            }
            const items: ProjectItem[] = []
            const archivedItems: ProjectItem[] = []
            for await (const itemDocs of queryDocumentPages(
              transaction,
              doc.ref.collection('items'),
            )) {
              const page = itemDocs.map((doc) => ({
                id: doc.id,
                item: doc.data() as ProjectItemDocument,
              }))
              const ids = page.flatMap(({ item }) => (item.kind === 'issue' ? [item.issueId] : []))
              const visible = await withFirestoreTransactionScope(db, transaction, (atomic) =>
                readVisibleIssueSources(atomic, ids, subject, true),
              )
              for (const { id, item } of page) {
                const target = item.archived ? archivedItems : items
                const fieldValues = item.fieldValues && projectFieldValues(fields, item.fieldValues)
                if (item.kind === 'draft') {
                  if (item.deleted) continue
                  target.push({
                    id,
                    kind: 'draft',
                    title: item.title,
                    ...(item.body !== undefined && { body: item.body }),
                    ...(item.contentVersion !== undefined && {
                      contentVersion: item.contentVersion,
                    }),
                    ...(fieldValues && { fieldValues }),
                  })
                  continue
                }
                const issue = visible.get(item.issueId)
                if (issue)
                  target.push({
                    id,
                    kind: 'issue',
                    issueId: item.issueId,
                    repositoryId: issue.repositoryId,
                    repositoryOwnerId: issue.ownerId,
                    repositoryName: issue.repositoryName,
                    title: issue.title,
                    number: issue.number,
                    closeReason: issue.closeReason ?? null,
                    ...(issue.milestone && { milestone: issue.milestone }),
                    ...(fieldValues && { fieldValues }),
                  })
              }
            }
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
    create(ownerId: string, id: string, title: string, ownerVersion?: number) {
      const receipt = receipts.doc(id)
      const counter = numbers.doc(ownerId)
      return runFirestoreTransaction(db, async (transaction) => {
        if (!(await matchesOwnerSnapshot(transaction, ownerId, ownerVersion))) return undefined
        const [recorded, numbered] = await readSnapshots(transaction, [receipt, counter])
        if (recorded.exists)
          return recorded.get('ownerId') === ownerId && recorded.get('title') === title
            ? { id, number: Number(recorded.get('number')), title }
            : undefined
        const number = Number(numbered.get('last') ?? 0) + 1
        transaction.set(db.collection('projectDirectoryChanges').doc(ownerId), {
          changedAt: Clock.serverTimestamp(),
        })
        transaction.create(projects.doc(id), { ownerId, number, title } satisfies ProjectDocument)
        const status = defaultStatusField()
        transaction.create(projects.doc(id).collection('fields').doc(status.id), status)
        transaction.create(receipt, { ownerId, number, title })
        transaction.set(counter, { last: number })
        return { id, number, title }
      })
    },
    rename(ownerId: string, id: string, title: string, ownerVersion?: number) {
      return change(ownerId, id, ownerVersion, async (transaction) => {
        transaction.set(db.collection('projectDirectoryChanges').doc(ownerId), {
          changedAt: Clock.serverTimestamp(),
        })
        transaction.update(projects.doc(id), { title })
        return true
      })
    },
    setClosed(
      ownerId: string,
      id: string,
      closed: boolean,
      version: number,
      ownerVersion?: number,
    ) {
      return change(ownerId, id, ownerVersion, async (transaction, project) => {
        const state = project.lifecycle ?? { closed: false, version: 0 }
        if (state.closed === closed || state.version !== version) return false
        transaction.set(db.collection('projectDirectoryChanges').doc(ownerId), {
          changedAt: Clock.serverTimestamp(),
        })
        transaction.update(projects.doc(id), { lifecycle: { closed, version: version + 1 } })
        return true
      })
    },
    remove(ownerId: string, id: string, ownerVersion?: number) {
      return change(ownerId, id, ownerVersion, async (transaction) => {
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
        transaction.set(db.collection('projectDirectoryChanges').doc(ownerId), {
          changedAt: Clock.serverTimestamp(),
        })
        transaction.delete(ref)
        return true
      })
    },
    /** Same-Owner personal Task handover joins the existing attempt, retaining the source receipt. */
    preparePersonalTaskDraft(scope: TransactionScope, subject: string): PreparePersonalTaskDraft {
      return async (task, intent) => {
        const handles = firestoreTransaction(scope)
        if (handles.db !== db) throw Error('Project task transfer transaction mismatch')
        const transaction = handles.transaction
        const project = projects.doc(intent.projectId)
        const record = await read(intent.projectId, transaction)
        if (!record || record.ownerId !== subject) return
        const itemId = stableTupleKey(['personal-task-draft', subject, task.id])
        const reference = project.collection('items').doc(itemId)
        const existing = (await transaction.get(reference)).data() as
          | ProjectItemDocument
          | undefined
        if (task.movedTo) {
          if (
            task.movedTo.itemId !== itemId ||
            !existing ||
            (existing.kind === 'draft' && existing.deleted)
          )
            return
          if (
            existing.kind === 'issue' &&
            !(await readVisibleIssueSource(scope, existing.issueId, subject))
          )
            return
          return { itemId }
        }
        if (record.lifecycle?.closed || existing) return
        const fields = (await queryDocuments(transaction, project.collection('fields'))).map(
          (doc) => doc.data() as ProjectFieldDefinition,
        )
        const fieldValues = taskDraftFields(fields, intent)
        if (!fieldValues) return
        return {
          itemId,
          commit: () =>
            transaction.create(reference, {
              kind: 'draft',
              title: task.title,
              fieldValues,
            } satisfies ProjectItemDocument),
        }
      }
    },
    createDraft(subject: string, scope: Scope): CreateDraft {
      return async ({ projectId, title, requestId }) => {
        const id = stableTupleKey([subject, projectId, requestId])
        const project = projects.doc(projectId)
        const reference = project.collection('items').doc(id)
        const receipt = project.collection('draftReceipts').doc(id)
        const created = await change(
          scope.ownerId,
          projectId,
          scope.ownerVersion ?? undefined,
          async (transaction) => {
            const current = await transaction.get(receipt)
            if (current.exists) {
              const item = (await transaction.get(reference)).data() as
                | ProjectItemDocument
                | undefined
              return (
                current.get('title') === title && !!item && !(item.kind === 'draft' && item.deleted)
              )
            }
            const fieldValues = initialFieldValues(
              (await queryDocuments(transaction, project.collection('fields'))).map(
                (doc) => doc.data() as ProjectFieldDefinition,
              ),
            )
            transaction.create(reference, {
              kind: 'draft',
              title,
              ...(fieldValues.length && { fieldValues }),
            } satisfies ProjectItemDocument)
            transaction.create(receipt, { title })
            return true
          },
        )
        return created ? id : undefined
      }
    },
    writeDraft(scope: Scope): DraftWriter {
      return (command) =>
        change(
          scope.ownerId,
          command.projectId,
          scope.ownerVersion ?? undefined,
          async (transaction) => {
            const ref = projects.doc(command.projectId).collection('items').doc(command.itemId)
            const item = (await transaction.get(ref)).data() as ProjectItemDocument | undefined
            if (item?.kind !== 'draft') return false
            const version = item.contentVersion ?? 0
            if (item.deleted)
              return command.action === 'delete' && version === command.expectedVersion + 1
            if (
              command.action === 'edit' &&
              (command.title.trim() !== command.title ||
                !command.title ||
                command.title.length > 512 ||
                command.body.length > 8192)
            )
              return false
            if (
              command.action === 'edit' &&
              version === command.expectedVersion + 1 &&
              item.title === command.title &&
              (item.body ?? '') === command.body
            )
              return true
            if (version !== command.expectedVersion) return false
            if (command.action === 'delete') {
              // Retain only the identity and revision, not the deleted draft content or field values.
              transaction.set(ref, {
                kind: 'draft',
                title: '',
                deleted: true,
                contentVersion: version + 1,
              } satisfies ProjectItemDocument)
            } else {
              if (item.title === command.title && (item.body ?? '') === command.body) return true
              transaction.update(ref, {
                title: command.title,
                body: command.body,
                contentVersion: version + 1,
              })
            }
            return true
          },
        )
    },
    convertDraft(subject: string, projectScope: Scope, repositoryScope: Scope): Conversion {
      return ({ projectId, itemId, repositoryId }) =>
        change(
          projectScope.ownerId,
          projectId,
          projectScope.ownerVersion ?? undefined,
          async (transaction) => {
            const project = projects.doc(projectId)
            const reference = project.collection('items').doc(itemId)
            const item = (await transaction.get(reference)).data() as
              | ProjectItemDocument
              | undefined
            if (!item || (item.kind === 'draft' && item.deleted)) return false
            const scope = { ...repositoryScope, repositoryId, subject }
            const issueId = stableTupleKey(['project-draft', projectId, itemId])
            if (item.kind === 'issue') {
              // Only the source created from this draft can serve as its conversion receipt.
              if (item.issueId !== issueId) return false
              const repository = await withFirestoreTransactionScope(db, transaction, (atomic) =>
                readRepositorySummary(atomic, repositoryId, subject),
              )
              return (
                repository?.ownerId === repositoryScope.ownerId &&
                (
                  await withFirestoreTransactionScope(db, transaction, (atomic) =>
                    readIssueSource(atomic, item.issueId),
                  )
                )?.repositoryId === repositoryId
              )
            }
            const link = project.collection('issueLinks').doc(issueId)
            if ((await transaction.get(link)).exists) return false
            const issue = await withFirestoreTransactionScope(db, transaction, (atomic) =>
              createRepositoryIssue(atomic, scope, issueId, item.title, item.body),
            )
            if (!issue) return false
            transaction.set(reference, {
              kind: 'issue',
              issueId,
              ...(item.archived && { archived: true }),
              ...(item.fieldValues && { fieldValues: item.fieldValues }),
            } satisfies ProjectItemDocument)
            transaction.create(link, { itemId })
            return true
          },
        )
    },
    writeField(subject: string, scope: Scope): FieldWriter {
      return (command) =>
        change(
          scope.ownerId,
          command.projectId,
          scope.ownerVersion ?? undefined,
          async (transaction) => {
            const project = projects.doc(command.projectId)
            const fields = project.collection('fields')
            if (command.action === 'create') {
              if (!validProjectField(command.field)) return false
              const reference = fields.doc(command.field.id)
              const existing = (await transaction.get(reference)).data() as
                | ProjectFieldDefinition
                | undefined
              if (existing)
                return (
                  !existing.retired &&
                  (existing.version ?? 0) <= 1 &&
                  existing.name === command.field.name &&
                  existing.kind === command.field.kind &&
                  existing.role === command.field.role &&
                  (existing.defaultOptionId ?? null) === (command.field.defaultOptionId ?? null) &&
                  existing.options.length === command.field.options.length &&
                  existing.options.every((option, index) =>
                    sameFieldOption(option, command.field.options[index]),
                  )
                )
              const definitions = await queryDocuments(transaction, fields)
              if (
                definitions.length >= 50 ||
                definitions.some(
                  (doc) =>
                    !doc.get('retired') &&
                    (String(doc.get('name')).toLowerCase() === command.field.name.toLowerCase() ||
                      (command.field.role === 'status' && doc.get('role') === 'status')),
                )
              )
                return false
              transaction.create(reference, { ...command.field, version: 1 })
              return true
            }
            if (command.action === 'update' || command.action === 'delete') {
              const reference = fields.doc(command.fieldId)
              const current = (await transaction.get(reference)).data() as
                | ProjectFieldDefinition
                | undefined
              if (!current) return false
              const next = changeFieldDefinition(current, command)
              if (!next) return false
              if (next === current) return true
              if (command.action === 'delete') {
                const views = await queryDocuments(transaction, project.collection('views'))
                if (
                  views.some(
                    (view) =>
                      !view.get('retired') &&
                      ((view.get('layout') === 'board' &&
                        view.get('groupFieldId') === command.fieldId) ||
                        (view.get('layout') === 'roadmap' &&
                          ['startFieldId', 'endFieldId', 'iterationFieldId'].some(
                            (key) => view.get('roadmap.' + key) === command.fieldId,
                          ))),
                  )
                )
                  return false
              }
              if (command.action === 'update') {
                const definitions = await queryDocuments(transaction, fields)
                if (
                  definitions.some(
                    (doc) =>
                      doc.id !== command.fieldId &&
                      !doc.get('retired') &&
                      String(doc.get('name')).toLowerCase() === next.name.toLowerCase(),
                  )
                )
                  return false
              }
              transaction.set(reference, next)
              return true
            }
            const itemRef = project.collection('items').doc(command.itemId)
            const [fieldSnapshot, itemSnapshot] = await readSnapshots(transaction, [
              fields.doc(command.fieldId),
              itemRef,
            ])
            const field = fieldSnapshot.data() as ProjectFieldDefinition | undefined
            const item = itemSnapshot.data() as ProjectItemDocument | undefined
            if (
              !field ||
              field.retired ||
              !item ||
              (item.kind === 'draft' && item.deleted) ||
              !validFieldValue(field, command.value)
            )
              return false
            if (
              item.kind === 'issue' &&
              !(await withFirestoreTransactionScope(db, transaction, (atomic) =>
                readVisibleIssueSource(atomic, item.issueId, subject),
              ))
            )
              return false
            const values = item.fieldValues ?? []
            const previous = values.find((entry) => entry.fieldId === command.fieldId)
            const version = previous?.version ?? 0
            if (version === command.expectedVersion + 1 && previous?.value === command.value)
              return true
            if (version !== command.expectedVersion) return false
            // Keep a versioned null for clearing; delayed writes cannot resurrect an old value.
            transaction.update(itemRef, {
              fieldValues: [
                ...values.filter((entry) => entry.fieldId !== command.fieldId),
                { fieldId: command.fieldId, value: command.value, version: version + 1 },
              ],
            })
            return true
          },
        )
    },
    writeView(scope: Scope): ViewWriter {
      return (command) =>
        change(
          scope.ownerId,
          command.projectId,
          scope.ownerVersion ?? undefined,
          async (transaction) => {
            const reference = projects
              .doc(command.projectId)
              .collection('views')
              .doc(command.viewId)
            const current = (await transaction.get(reference)).data() as
              | (Omit<ProjectViewSummary, 'id'> & { retired?: boolean })
              | undefined
            if (command.action !== 'delete') {
              const layout = command.layout ?? current?.layout ?? 'table'
              const groupFieldId =
                layout === 'board' ? (command.groupFieldId ?? current?.groupFieldId) : null
              if (layout !== 'table' && layout !== 'board' && layout !== 'roadmap') return false
              const roadmap =
                layout === 'roadmap'
                  ? (command.roadmap ??
                    current?.roadmap ?? {
                      startFieldId: null,
                      endFieldId: null,
                      iterationFieldId: null,
                    })
                  : null
              if (roadmap) {
                if (roadmap.iterationFieldId && (roadmap.startFieldId || roadmap.endFieldId))
                  return false
                const fields = projects.doc(command.projectId).collection('fields')
                const refs = [
                  [roadmap.startFieldId, 'date'],
                  [roadmap.endFieldId, 'date'],
                  [roadmap.iterationFieldId, 'iteration'],
                ] as const
                for (const [id, kind] of refs) {
                  if (!id) continue
                  if (!/^[a-z0-9-]{1,128}$/i.test(id)) return false
                  const field = (await transaction.get(fields.doc(id))).data() as
                    | ProjectFieldDefinition
                    | undefined
                  if (!field || field.retired || field.kind !== kind) return false
                }
              }
              if (layout === 'board') {
                if (!groupFieldId) return false
                const field = (
                  await transaction.get(
                    projects.doc(command.projectId).collection('fields').doc(groupFieldId),
                  )
                ).data() as ProjectFieldDefinition | undefined
                if (
                  !field ||
                  field.retired ||
                  (field.kind !== 'single-select' && field.kind !== 'iteration')
                )
                  return false
              }
              const { name, filter, sort } = command
              const definition = { layout, groupFieldId, roadmap, name, filter, sort }
              if (command.action === 'create') {
                if (current)
                  return (
                    !current.retired &&
                    current.version === 1 &&
                    current.name === name &&
                    current.filter === filter &&
                    current.sort === sort &&
                    current.layout === layout &&
                    (current.groupFieldId ?? null) === (groupFieldId ?? null) &&
                    (current.roadmap?.startFieldId ?? null) === (roadmap?.startFieldId ?? null) &&
                    (current.roadmap?.endFieldId ?? null) === (roadmap?.endFieldId ?? null) &&
                    (current.roadmap?.iterationFieldId ?? null) ===
                      (roadmap?.iterationFieldId ?? null)
                  )
                transaction.create(reference, { ...definition, version: 1 })
              } else {
                if (!current || current.retired || current.version !== command.version) return false
                transaction.update(reference, { ...definition, version: current.version + 1 })
              }
              return true
            }
            if (!current || current.retired || current.version !== command.version) return false
            transaction.update(reference, { retired: true, version: current.version + 1 })
            return true
          },
        )
    },
    writeItemArchive(subject: string, scope: Scope): SetItemArchived {
      return ({ projectId, itemId, archived }) =>
        change(scope.ownerId, projectId, scope.ownerVersion ?? undefined, async (transaction) => {
          const reference = projects.doc(projectId).collection('items').doc(itemId)
          const item = (await transaction.get(reference)).data() as ProjectItemDocument | undefined
          if (!item || (item.kind === 'draft' && item.deleted)) return false
          if (item.kind === 'issue') {
            if (
              !(await withFirestoreTransactionScope(db, transaction, (atomic) =>
                readVisibleIssueSource(atomic, item.issueId, subject),
              ))
            )
              return false
          }
          transaction.update(reference, { archived })
          return true
        })
    },
    writeRepositoryLink(subject: string, scope: Scope): WriteRepositoryLink {
      return ({ projectId, repositoryId, action }) =>
        change(scope.ownerId, projectId, scope.ownerVersion ?? undefined, async (transaction) => {
          const repository = await withFirestoreTransactionScope(db, transaction, (atomic) =>
            readRepositorySummary(atomic, repositoryId, subject),
          )
          if (!canLinkRepository(scope.ownerId, repository)) return false
          const reference = links.doc(stableTupleKey([projectId, repositoryId]))
          if (action === 'link') transaction.set(reference, { projectId, repositoryId })
          else {
            if (!(await transaction.get(reference)).exists) return false
            transaction.delete(reference)
          }
          return true
        })
    },
    issueItems(projectId: string, subject: string, scope: Scope): ManageIssueItems {
      const project = projects.doc(projectId)
      const items = project.collection('items')
      const issueLinks = project.collection('issueLinks')
      return {
        async add(issueId) {
          const result = await change(
            scope.ownerId,
            projectId,
            scope.ownerVersion ?? undefined,
            async (transaction) => {
              const source = await withFirestoreTransactionScope(db, transaction, (atomic) =>
                readVisibleIssueSource(atomic, issueId, subject),
              )
              if (!source) return null
              const link = issueLinks.doc(issueId)
              const linked = (await transaction.get(link)).get('itemId')
              if (typeof linked === 'string') return linked
              const item = items.doc()
              const fieldValues = initialFieldValues(
                (await queryDocuments(transaction, project.collection('fields'))).map(
                  (doc) => doc.data() as ProjectFieldDefinition,
                ),
              )
              transaction.create(item, {
                kind: 'issue',
                issueId,
                ...(fieldValues.length && { fieldValues }),
              } satisfies ProjectItemDocument)
              transaction.create(link, { itemId: item.id })
              return item.id
            },
          )
          return result === false ? undefined : result
        },
        remove(itemId) {
          return change(
            scope.ownerId,
            projectId,
            scope.ownerVersion ?? undefined,
            async (transaction) => {
              const item = items.doc(itemId)
              const current = (await transaction.get(item)).data() as
                | ProjectItemDocument
                | undefined
              if (current?.kind !== 'issue') return false
              transaction.delete(issueLinks.doc(current.issueId))
              transaction.delete(item)
              return true
            },
          )
        },
      }
    },
    setVisibility: ((input, ownerVersion) =>
      change(input.ownerId, input.id, ownerVersion ?? undefined, async (transaction, project) => {
        const current = project.visibility ?? { visible: false, version: 0 }
        if (current.version === input.version + 1 && current.visible === input.visible) return true
        if (current.version !== input.version) return false
        transaction.update(projects.doc(input.id), {
          visibility: { visible: input.visible, version: input.version + 1 },
        })
        return true
      })) satisfies SetVisibility,
  }
}

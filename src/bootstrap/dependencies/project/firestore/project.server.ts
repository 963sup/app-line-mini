import { canLinkRepository } from '../../../../contexts/project/contracts/persistence.ts'
import {
  readRepositorySummary,
  readVisibleIssueSource,
  readIssueSource,
  createIssueFromDraft,
} from '../../../operations/repository/collaboration.server.ts'
import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { projectRepositoryLinks } from '../../../../infrastructure/persistence/project/firestore/repository-links.server.ts'
import {
  readAccountOwnership,
  matchesResourceOwnerSnapshot,
} from '../../../operations/account/collaboration.server.ts'
import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { ProjectListEntry } from '../../../../contexts/project/contracts/persistence.ts'
import type { ProjectItem } from '../../../../contexts/project/contracts/persistence.ts'
import type { ProjectViewSummary } from '../../../../contexts/project/contracts/persistence.ts'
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
type ProjectItemDocument =
  | { kind: 'draft'; title: string; archived?: boolean }
  | { kind: 'issue'; issueId: string; archived?: boolean }
type Scope = { ownerId: string; ownerVersion: number | null }
const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

export function firestoreProjects(db: Firestore) {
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

  function change(
    ownerId: string,
    id: string,
    version: number | undefined,
    write: (transaction: Transaction, project: ProjectDocument) => Promise<boolean>,
  ) {
    return db.runTransaction(async (transaction) => {
      const project = await read(id, transaction)
      if (
        !project ||
        project.ownerId !== ownerId ||
        !(await matchesOwnerSnapshot(transaction, ownerId, version))
      )
        return false
      return write(transaction, project)
    })
  }

  return {
    read,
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
    async hasReadableIssue(issueId: string, subject: string) {
      return db.runTransaction(
        async (transaction) => {
          return Boolean(
            await withFirestoreTransactionScope(db, transaction, (atomic) =>
              readVisibleIssueSource(atomic, issueId, subject),
            ),
          )
        },
        { readOnly: true },
      )
    },
    async summaries(ownerId: string, subject: string) {
      return db.runTransaction(
        async (transaction) => {
          if (ownerId !== subject) {
            if (!ownerId.startsWith('organization:')) return []
            const membership = (
              await withFirestoreTransactionScope(db, transaction, (scope) =>
                readAccountOwnership(ownerId, scope),
              )
            )?.members
            if (!Array.isArray(membership) || !membership.includes(subject)) return []
          }
          const result = await transaction.get(projects.where('ownerId', '==', ownerId))
          return result.docs.map((doc) => ({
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
      return db.runTransaction(
        async (transaction) => {
          if (
            ownerId !== subject &&
            (ownerVersion === undefined ||
              !(await matchesOwnerSnapshot(transaction, ownerId, ownerVersion)))
          )
            return []
          const owned = projects.where('ownerId', '==', ownerId)
          const found = await transaction.get(
            projectNumber === undefined
              ? owned
              : owned.where('number', '==', projectNumber).limit(1),
          )
          return Promise.all(
            found.docs
              .sort((a, b) => Number(a.get('number')) - Number(b.get('number')))
              .map(async (doc): Promise<ProjectListEntry> => {
                const { ownerId: _, ...project } = doc.data() as ProjectDocument
                const entry = { ...project, updatedAt: doc.updateTime.toMillis(), id: doc.id }
                if (summaryOnly) return { ...entry, items: [], repositories: [] }
                const [itemDocs, viewDocs, repositoryLinks] = await Promise.all([
                  transaction.get(doc.ref.collection('items')),
                  transaction.get(doc.ref.collection('views')),
                  transaction.get(links.where('projectId', '==', doc.id)),
                ])
                const views: ProjectViewSummary[] = viewDocs.docs.flatMap((view) => {
                  const { retired, ...fields } = view.data() as Omit<ProjectViewSummary, 'id'> & {
                    retired?: boolean
                  }
                  return retired ? [] : [{ id: view.id, ...fields }]
                })
                const repositories: ProjectListEntry['repositories'] = []
                for (const link of repositoryLinks.docs) {
                  const id = String(link.get('repositoryId'))
                  const repository = await withFirestoreTransactionScope(
                    db,
                    transaction,
                    (atomic) => readRepositorySummary(atomic, id, subject),
                  )
                  if (repository?.ownerId === ownerId)
                    repositories.push({ id, name: repository.name })
                }
                const items: ProjectItem[] = []
                const archivedItems: ProjectItem[] = []
                for (const snapshot of itemDocs.docs) {
                  const item = snapshot.data() as ProjectItemDocument
                  const target = item.archived ? archivedItems : items
                  if (item.kind === 'draft') {
                    target.push({ id: snapshot.id, kind: 'draft', title: item.title })
                    continue
                  }
                  const issue = await withFirestoreTransactionScope(db, transaction, (atomic) =>
                    readVisibleIssueSource(atomic, item.issueId, subject),
                  )
                  if (issue)
                    target.push({
                      id: snapshot.id,
                      kind: 'issue',
                      issueId: item.issueId,
                      repositoryId: issue.repositoryId,
                      repositoryOwnerId: issue.ownerId,
                      repositoryName: issue.repositoryName,
                      title: issue.title,
                      number: issue.number,
                      closeReason: issue.closeReason ?? null,
                    })
                }
                return {
                  ...entry,
                  items,
                  repositories,
                  ...(archivedItems.length > 0 && { archivedItems }),
                  ...(views.length > 0 && { views }),
                }
              }),
          )
        },
        { readOnly: true },
      )
    },
    create(ownerId: string, id: string, title: string, ownerVersion?: number) {
      const receipt = receipts.doc(id)
      const counter = numbers.doc(ownerId)
      return db.runTransaction(async (transaction) => {
        if (!(await matchesOwnerSnapshot(transaction, ownerId, ownerVersion))) return undefined
        const [recorded, numbered] = await transaction.getAll(receipt, counter)
        if (recorded.exists)
          return recorded.get('ownerId') === ownerId && recorded.get('title') === title
            ? { id, number: Number(recorded.get('number')), title }
            : undefined
        const number = Number(numbered.get('last') ?? 0) + 1
        transaction.create(projects.doc(id), { ownerId, number, title } satisfies ProjectDocument)
        transaction.create(receipt, { ownerId, number, title })
        transaction.set(counter, { last: number })
        return { id, number, title }
      })
    },
    rename(ownerId: string, id: string, title: string, ownerVersion?: number) {
      return change(ownerId, id, ownerVersion, async (transaction) => {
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
        const id = key(subject, projectId, requestId)
        const project = projects.doc(projectId)
        const reference = project.collection('items').doc(id)
        const receipt = project.collection('draftReceipts').doc(id)
        const created = await change(
          scope.ownerId,
          projectId,
          scope.ownerVersion ?? undefined,
          async (transaction) => {
            const current = await transaction.get(receipt)
            if (current.exists) return current.get('title') === title
            transaction.create(reference, { kind: 'draft', title } satisfies ProjectItemDocument)
            transaction.create(receipt, { title })
            return true
          },
        )
        return created ? id : undefined
      }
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
              ProjectItemDocument | undefined
            if (!item) return false
            const scope = { ...repositoryScope, repositoryId, subject }
            if (item.kind === 'issue') {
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
            const issueId = key('project-draft', projectId, itemId)
            const link = project.collection('issueLinks').doc(issueId)
            if ((await transaction.get(link)).exists) return false
            const issue = await withFirestoreTransactionScope(db, transaction, (atomic) =>
              createIssueFromDraft(atomic, scope, issueId, item.title),
            )
            if (!issue) return false
            transaction.set(reference, {
              kind: 'issue',
              issueId,
              ...(item.archived && { archived: true }),
            } satisfies ProjectItemDocument)
            transaction.create(link, { itemId })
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
              (Omit<ProjectViewSummary, 'id'> & { retired?: boolean }) | undefined
            if (command.action === 'create') {
              const { name, filter, sort } = command
              if (current)
                return (
                  !current.retired &&
                  current.version === 1 &&
                  current.name === name &&
                  current.filter === filter &&
                  current.sort === sort
                )
              transaction.create(reference, { layout: 'table', name, filter, sort, version: 1 })
            } else {
              if (!current || current.retired || current.version !== command.version) return false
              const update =
                command.action === 'delete'
                  ? { retired: true }
                  : {
                      name: command.name,
                      filter: command.filter,
                      sort: command.sort,
                    }
              transaction.update(reference, { ...update, version: current.version + 1 })
            }
            return true
          },
        )
    },
    writeItemArchive(subject: string, scope: Scope): SetItemArchived {
      return ({ projectId, itemId, archived }) =>
        change(scope.ownerId, projectId, scope.ownerVersion ?? undefined, async (transaction) => {
          const reference = projects.doc(projectId).collection('items').doc(itemId)
          const item = (await transaction.get(reference)).data() as ProjectItemDocument | undefined
          if (!item) return false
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
          const reference = links.doc(key(projectId, repositoryId))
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
          let itemId: string | undefined
          const changed = await change(
            scope.ownerId,
            projectId,
            scope.ownerVersion ?? undefined,
            async (transaction) => {
              if (
                !(await withFirestoreTransactionScope(db, transaction, (atomic) =>
                  readVisibleIssueSource(atomic, issueId, subject),
                ))
              )
                return false
              const link = issueLinks.doc(issueId)
              const linked = (await transaction.get(link)).get('itemId')
              if (typeof linked === 'string') {
                itemId = linked
              } else {
                const item = items.doc()
                itemId = item.id
                transaction.create(item, { kind: 'issue', issueId } satisfies ProjectItemDocument)
                transaction.create(link, { itemId })
              }
              return true
            },
          )
          return changed ? itemId : undefined
        },
        remove(itemId) {
          return change(
            scope.ownerId,
            projectId,
            scope.ownerVersion ?? undefined,
            async (transaction) => {
              const item = items.doc(itemId)
              const current = (await transaction.get(item)).data() as
                ProjectItemDocument | undefined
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

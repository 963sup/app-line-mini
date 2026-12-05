import type { RepositoryEventBus } from '../../application/ports/out/repository-event-bus.ts'
import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { Issue, IssueChange, IssueClosed } from '../../contracts/index.ts'
import type { Port } from '../../application/ports/out/manage-issue.ts'
import { firestoreRepositories } from './firestore-repository.server.ts'

type Scope = { id: string; ownerId: string; ownerVersion: number | null; subject: string }
type IssueDocument = Omit<Issue, 'id' | 'evidence' | 'relations'>
const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

export function firestoreIssues(db: Firestore) {
  const issues = db.collection('issues')
  const counts = db.collection('issueNumbers')
  const assignments = db.collection('issueAssignments')
  const repositories = firestoreRepositories(db)

  async function readableScope(transaction: Transaction, scope: Scope) {
    const repository = await repositories.readable(scope.id, scope.subject, transaction)
    if (repository?.ownerId !== scope.ownerId) return undefined
    if (
      scope.ownerVersion !== null &&
      (await transaction.get(db.collection('accounts').doc(scope.ownerId))).get('version') !==
        scope.ownerVersion
    )
      return undefined
    return repository
  }

  async function create(transaction: Transaction, scope: Scope, id: string, title: string) {
    const repository = await readableScope(transaction, scope)
    if (!repository) return undefined
    const reference = issues.doc(id)
    const counter = counts.doc(scope.id)
    const [snapshot, numbered] = await transaction.getAll(reference, counter)
    const current = snapshot.data() as IssueDocument | undefined
    if (current)
      return current.repositoryId === scope.id && current.title === title
        ? { ...current, id, assigneeId: null, closeReason: null, version: 1 }
        : undefined
    if (repository.archived) return undefined
    const number = Number(numbered.get('last') ?? 0) + 1
    const issue = {
      repositoryId: scope.id,
      number,
      title,
      assigneeId: null,
      closeReason: null,
      version: 1,
    } satisfies IssueDocument
    transaction.create(reference, issue)
    transaction.set(counter, { last: number })
    return { id, ...issue }
  }

  async function change(
    bus: RepositoryEventBus<Transaction>,
    scope: Scope,
    id: string,
    version: number,
    command: IssueChange,
  ) {
    const committed = await db.runTransaction(async (transaction) => {
      const repository = await readableScope(transaction, scope)
      if (!repository || repository.archived) return undefined
      const reference = issues.doc(id)
      const current = (await transaction.get(reference)).data() as IssueDocument | undefined
      if (current?.repositoryId !== scope.id || current.version !== version) return undefined
      const next: IssueDocument = { ...current, version: version + 1 }
      let closed: IssueClosed | undefined
      if (command.action === 'assign') {
        const recipient = command.assigneeId
        if (recipient !== null) {
          if (
            !(await transaction.get(db.collection('users').doc(recipient))).exists ||
            !(await repositories.readable(scope.id, recipient, transaction))
          )
            return undefined
          if (recipient !== current.assigneeId)
            transaction.create(assignments.doc(key(id, String(next.version), recipient)), {
              issueId: id,
              version: next.version,
              recipientId: recipient,
              occurredAt: Date.now(),
            })
        }
        next.assigneeId = recipient
      } else if (command.action === 'close') {
        if (current.closeReason !== null) return undefined
        const event: IssueClosed = {
          type: 'issue.closed',
          id: key(id, String(next.version)),
          repositoryId: scope.id,
          issueId: id,
          number: current.number,
          version: next.version,
          actorId: scope.subject,
          occurredAt: Date.now(),
          reason: command.reason,
        }
        bus.publish(transaction, event)
        closed = event
        next.closeReason = command.reason
      } else {
        if (current.closeReason === null) return undefined
        next.closeReason = null
      }
      transaction.set(reference, next)
      return { issue: { id, ...next }, closed }
    })
    if (committed?.closed) await bus.dispatch(committed.closed)
    return committed?.issue
  }

  return {
    create,
    commands(scope: Scope, bus: RepositoryEventBus<Transaction>): Port {
      return {
        create: (requestId, title) =>
          db.runTransaction((transaction) =>
            create(transaction, scope, key(scope.id, scope.subject, requestId), title),
          ),
        change: (id, version, command) => change(bus, scope, id, version, command),
      }
    },
    list(scope: Scope) {
      return db.runTransaction(
        async (transaction) => {
          if (!(await readableScope(transaction, scope))) return []
          const edges = db.collection('issueRelations')
          const [snapshots, evidence, source, target] = await Promise.all([
            transaction.get(issues.where('repositoryId', '==', scope.id)),
            transaction.get(db.collection('issueEvidence').where('repositoryId', '==', scope.id)),
            transaction.get(edges.where('sourceRepositoryId', '==', scope.id)),
            transaction.get(edges.where('targetRepositoryId', '==', scope.id)),
          ])
          const results = new Map(
            snapshots.docs.map((doc): [string, Issue] => [
              doc.id,
              { id: doc.id, ...(doc.data() as IssueDocument) },
            ]),
          )
          for (const entry of evidence.docs) {
            const local = results.get(entry.get('issueId'))
            if (!local) continue
            const revisionId = String(entry.get('revisionId'))
            const document = await transaction.get(
              db.collection('documentRevisions').doc(revisionId),
            )
            if (document.get('repositoryId') === scope.id)
              (local.evidence ??= []).push({
                revisionId,
                documentId: String(document.get('documentId')),
                title: String(document.get('title')),
                version: Number(document.get('version')),
              })
          }
          for (const { records, incoming } of [
            { records: source.docs, incoming: false },
            { records: target.docs, incoming: true },
          ]) {
            for (const edge of records) {
              const local = results.get(edge.get(incoming ? 'targetId' : 'sourceId'))
              if (!local) continue
              const remote = await transaction.get(
                issues.doc(edge.get(incoming ? 'sourceId' : 'targetId')),
              )
              const repositoryId = remote.get('repositoryId')
              if (typeof repositoryId !== 'string') continue
              const repository = await repositories.readable(
                repositoryId,
                scope.subject,
                transaction,
              )
              if (repository)
                (local.relations ??= []).push({
                  kind: edge.get('kind'),
                  incoming,
                  repositoryId,
                  ownerId: repository.ownerId,
                  number: Number(remote.get('number')),
                  title: String(remote.get('title')),
                })
            }
          }
          return [...results.values()].sort((a, b) => b.number - a.number)
        },
        { readOnly: true },
      )
    },
  }
}

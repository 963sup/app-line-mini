import { markCollaborationChange } from './collaboration-change.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { permitsIssueRelation } from '../../../../contexts/repository/contracts/persistence.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { RepositoryProvider } from './repository.server.ts'
import type {
  RelationIntent,
  WriteRelation,
} from '../../../../contexts/repository/contracts/persistence.ts'

type Scope = { ownerId: string; ownerVersion: number | null }
type Edge = {
  sourceId: string
  targetId: string
  sourceRepositoryId: string
  targetRepositoryId: string
  kind: RelationIntent['kind']
}

export function firestoreRelations(firestoreRepositories: RepositoryProvider, db: Firestore) {
  const edges = db.collection('issueRelations')
  const issues = db.collection('issues')
  const repository = firestoreRepositories(db)
  return (
      subject: string,
      repositoryId: string,
      source: Scope,
      target: Scope,
      replacement?: Scope,
    ): WriteRelation =>
    (intent) =>
      runFirestoreTransaction(db, async (transaction) => {
        const graph = db.collection('issueGraphVersions').doc(intent.kind)
        const epoch = (await transaction.get(graph)).get('version') ?? 0
        const subIssue = intent.kind === 'sub-issue'
        const from = await repository.scope(
          transaction,
          { ...source, repositoryId, subject },
          'triage',
        )
        const to = await repository.scope(
          transaction,
          {
            ...target,
            repositoryId: intent.targetRepositoryId,
            subject,
          },
          subIssue ? 'triage' : 'read',
        )
        if (!from || from.archived || !to || (subIssue && to.archived)) return false
        if (
          (await transaction.get(issues.doc(intent.sourceId))).get('repositoryId') !== repositoryId
        )
          return false
        const endpoint = await transaction.get(
          issues
            .where('repositoryId', '==', intent.targetRepositoryId)
            .where('number', '==', intent.targetNumber)
            .limit(1),
        )
        const child = endpoint.docs[0]?.id
        if (!child || child === intent.sourceId) return false
        const reference = (parent: string) =>
          edges.doc(stableTupleKey([intent.kind, parent, child]))
        const previous = reference(intent.sourceId)
        const existing = (await transaction.get(previous)).exists
        if (intent.action === 'unlink') {
          if (!existing) return false
          transaction.delete(previous)
        } else {
          let parent = intent.sourceId
          let parentRepository = repositoryId
          if (intent.action === 'reparent') {
            if (!subIssue || !existing || !intent.newParent || !replacement) return false
            parentRepository = intent.newParent.repositoryId
            const destination = await repository.scope(
              transaction,
              {
                ...replacement,
                repositoryId: parentRepository,
                subject,
              },
              'triage',
            )
            if (!destination || destination.archived) return false
            const next = await transaction.get(
              issues
                .where('repositoryId', '==', parentRepository)
                .where('number', '==', intent.newParent.number)
                .limit(1),
            )
            parent = next.docs[0]?.id ?? ''
            if (!parent || parent === intent.sourceId) return false
          } else if (existing) return true
          const recorded = await transaction.get(edges.where('kind', '==', intent.kind))
          const other = recorded.docs
            .filter((doc) => intent.action !== 'reparent' || doc.id !== previous.id)
            .map((doc) => doc.data() as Edge)
          if (!permitsIssueRelation(other, parent, child, subIssue)) return false
          if (intent.action === 'reparent') transaction.delete(previous)
          transaction.create(reference(parent), {
            kind: intent.kind,
            sourceId: parent,
            targetId: child,
            sourceRepositoryId: parentRepository,
            targetRepositoryId: intent.targetRepositoryId,
          } satisfies Edge)
        }
        // Notify each affected repository once. Never replicate the opposite endpoint.
        const affected = new Set([repositoryId, intent.targetRepositoryId])
        if (intent.action === 'reparent' && intent.newParent)
          affected.add(intent.newParent.repositoryId)
        for (const id of affected) markCollaborationChange(db, transaction, id)
        transaction.set(graph, { version: Number(epoch) + 1 })
        return true
      })
}

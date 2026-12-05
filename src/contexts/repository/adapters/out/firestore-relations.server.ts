import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { firestoreRepositories } from './firestore-repository.server.ts'
import type {
  RelationIntent,
  WriteRelation,
} from '../../application/ports/out/manage-issue-relations.ts'

type Scope = { ownerId: string; ownerVersion: number | null }
type Edge = {
  sourceId: string
  targetId: string
  sourceRepositoryId: string
  targetRepositoryId: string
  kind: RelationIntent['kind']
}

function permits(edges: Edge[], parent: string, child: string, subIssue: boolean) {
  if (parent === child) return false
  const down = new Map<string, string[]>()
  const parents = new Map<string, string>()
  for (const edge of edges) {
    const existing = down.get(edge.sourceId) ?? []
    existing.push(edge.targetId)
    down.set(edge.sourceId, existing)
    parents.set(edge.targetId, edge.sourceId)
  }
  if (subIssue && (parents.has(child) || (down.get(parent)?.length ?? 0) >= 100)) return false
  const pending = [{ id: child, depth: 0 }]
  const visited = new Set<string>()
  let deepest = 0
  while (pending.length) {
    const { id, depth } = pending.pop()!
    if (id === parent) return false
    if (visited.has(id)) continue
    visited.add(id)
    deepest = Math.max(deepest, depth)
    for (const successor of down.get(id) ?? []) pending.push({ id: successor, depth: depth + 1 })
  }
  if (!subIssue) return true
  let ancestor = parents.get(parent)
  let ancestors = 0
  while (ancestor && ancestors <= 8) {
    ancestor = parents.get(ancestor)
    ancestors++
  }
  return ancestors + deepest + 1 <= 8
}

export function firestoreRelations(db: Firestore) {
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
      db.runTransaction(async (transaction) => {
        const graph = db.collection('issueGraphVersions').doc(intent.kind)
        const epoch = (await transaction.get(graph)).get('version') ?? 0
        const subIssue = intent.kind === 'sub-issue'
        const from = await repository.scope(transaction, { ...source, repositoryId, subject })
        const to = await repository.scope(transaction, {
          ...target,
          repositoryId: intent.targetRepositoryId,
          subject,
        })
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
          edges.doc(
            createHash('sha256')
              .update(JSON.stringify([intent.kind, parent, child]))
              .digest('hex'),
          )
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
            const destination = await repository.scope(transaction, {
              ...replacement,
              repositoryId: parentRepository,
              subject,
            })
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
          if (!permits(other, parent, child, subIssue)) return false
          if (intent.action === 'reparent') transaction.delete(previous)
          transaction.create(reference(parent), {
            kind: intent.kind,
            sourceId: parent,
            targetId: child,
            sourceRepositoryId: parentRepository,
            targetRepositoryId: intent.targetRepositoryId,
          } satisfies Edge)
        }
        transaction.set(graph, { version: Number(epoch) + 1 })
        return true
      })
}

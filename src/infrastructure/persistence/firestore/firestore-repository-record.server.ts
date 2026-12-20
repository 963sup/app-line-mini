import type { ConfirmedToolLocation } from '../../../contexts/communication/contracts/channel-persistence.api.ts'
import { stableTupleKey } from './firestore-stable-tuple-key.server.ts'

type RepositoryRecord = {
  ownerId: string
  repositoryId: string
  ownerGeneration: number
  id: string
}
export type ToolLocation = RepositoryRecord & { source?: ConfirmedToolLocation['source'] }

export function matchesRepositoryRecord(
  stored: Partial<RepositoryRecord>,
  scope: RepositoryRecord,
) {
  return (
    stored.id === scope.id &&
    stored.ownerId === scope.ownerId &&
    stored.repositoryId === scope.repositoryId &&
    stored.ownerGeneration === scope.ownerGeneration
  )
}

/** A missing document can be created. A mismatched document must never be adopted or overwritten. */
export function readToolValue<T extends { id: string }>(
  stored: FirebaseFirestore.DocumentData | undefined,
  scope: ToolLocation,
): T | null | undefined {
  if (!stored) return
  if (!matchesRepositoryRecord(stored, scope) || stored.value?.id !== scope.id) return null
  const { source } = scope
  if (
    source
      ? stored.source?.policyId !== source.policyId ||
        stored.source.origin !== source.origin ||
        stored.source.id !== source.id ||
        stored.source.version !== source.version
      : stored.source !== undefined
  )
    return null
  return stored.value as T
}

/** Only for native records whose query already binds the repository and ownership generation. */
export function matchesNativeKey(
  doc: FirebaseFirestore.QueryDocumentSnapshot,
  scope: Pick<RepositoryRecord, 'ownerId' | 'repositoryId'>,
) {
  const id: unknown = doc.get('id')
  return (
    typeof id === 'string' && doc.id === stableTupleKey([scope.ownerId, scope.repositoryId, id])
  )
}

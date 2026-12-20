import type { SnapshotMetadata } from 'firebase/firestore'

/** Client cache and locally pending writes are not confirmed source snapshots. */
export function isAuthoritativeSnapshot(
  metadata: Pick<SnapshotMetadata, 'fromCache' | 'hasPendingWrites'>,
) {
  return !metadata.fromCache && !metadata.hasPendingWrites
}

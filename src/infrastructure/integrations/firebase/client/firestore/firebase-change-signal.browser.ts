import { isAuthoritativeSnapshot } from './firebase-snapshot-authority.protocol.ts'
import { Timestamp, onSnapshot } from 'firebase/firestore'
import type { DocumentReference, FirestoreError } from 'firebase/firestore'

/** The initial server snapshot closes the gap after the first HTTP read. Ignore local echoes. */
export function watchChangeSignal(
  reference: DocumentReference,
  changed: (revision: string) => void,
  failed: (error: FirestoreError) => void,
) {
  let last: Timestamp | null | undefined
  return onSnapshot(
    reference,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!isAuthoritativeSnapshot(snapshot.metadata)) return
      const value: unknown = snapshot.get('changedAt')
      const next = value instanceof Timestamp ? value : null
      const previous = last
      last = next
      if (previous === undefined || (next ? !previous?.isEqual(next) : previous !== null))
        changed(next ? next.seconds + '.' + next.nanoseconds : '')
    },
    failed,
  )
}

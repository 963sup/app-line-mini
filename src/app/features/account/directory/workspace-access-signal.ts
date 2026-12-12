import { isAuthoritativeSnapshot } from '../../../../infrastructure/integrations/firebase/client/firestore/snapshot-authority'
import { doc, onSnapshot, Timestamp, type FirestoreError } from 'firebase/firestore'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser'

/** First authoritative snapshot also invalidates the pre-listener HTTP read, closing the startup gap. */
export function watchWorkspaceAccess(
  scopeId: string,
  changed: () => void,
  failed: (error: FirestoreError) => void,
) {
  let last: Timestamp | null | undefined
  return onSnapshot(
    doc(firebaseFirestore(), 'workspaceAccessChanges', scopeId),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!isAuthoritativeSnapshot(snapshot.metadata)) return
      const value: unknown = snapshot.get('changedAt')
      const next = value instanceof Timestamp ? value : null
      const previous = last
      last = next
      if (previous === undefined || (next ? !previous?.isEqual(next) : previous !== null)) changed()
    },
    failed,
  )
}

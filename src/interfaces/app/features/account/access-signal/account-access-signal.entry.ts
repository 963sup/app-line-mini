import { doc } from 'firebase/firestore'
import type { FirestoreError } from 'firebase/firestore'
import { watchChangeSignal } from '../../../../../infrastructure/integrations/firebase/client/firestore/firebase-change-signal.browser'
import { firebaseFirestore } from '../../../../../infrastructure/integrations/firebase/client/firestore/firebase-firestore.browser'

export function watchAccountAccess(
  scopeId: string,
  changed: () => void,
  failed: (error: FirestoreError) => void,
) {
  return watchChangeSignal(
    doc(firebaseFirestore(), 'workspaceAccessChanges', scopeId),
    changed,
    failed,
  )
}

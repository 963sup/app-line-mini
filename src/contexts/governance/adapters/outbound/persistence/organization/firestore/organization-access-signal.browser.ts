import { doc } from 'firebase/firestore'
import { watchChangeSignal } from '../../../../../../../infrastructure/integrations/firebase/client/firestore/firebase-change-signal.browser.ts'
import { firebaseFirestore } from '../../../../../../../infrastructure/integrations/firebase/client/firestore/firebase-firestore.browser.ts'

/** A change signal is an invalidation prompt, never an authorization result. */
export function watchAccountAccess(
  scopeId: string,
  changed: () => void,
  failed: (error: unknown) => void,
) {
  return watchChangeSignal(
    doc(firebaseFirestore(), 'workspaceAccessChanges', scopeId),
    changed,
    failed,
  )
}

import { useEffect, useEffectEvent } from 'react'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { doc } from 'firebase/firestore'
import { watchChangeSignal } from '../../../infrastructure/integrations/firebase/client/firestore/change-signal.browser'
import { firebaseFirestore } from '../../../infrastructure/integrations/firebase/client/firestore/firestore.browser'

/** Only an active reader watches the timestamp. The server reauthorizes the actual query.
 * Team-only access can exceed client Rules, so a denied signal falls back to a fresh server read.
 */
export function useCollaborationUpdates(
  subject: string,
  repositoryId: string,
  queryKey: QueryKey | undefined,
) {
  const client = useQueryClient()
  const enabled = !!queryKey
  const refresh = useEffectEvent((actor: string, repo: string, failed: boolean) => {
    if (!queryKey || actor !== subject || repo !== repositoryId) return
    const filters = { queryKey, exact: true }
    if (failed) {
      void client.resetQueries(filters)
      return
    }
    // Invalidation alone can reuse an unfinished read from before the change.
    void client.cancelQueries(filters)
    void client.invalidateQueries(filters)
  })
  useEffect(() => {
    if (!enabled) return
    const ref = doc(firebaseFirestore(), 'repositories', repositoryId, 'changes', 'collaboration')
    return watchChangeSignal(
      ref,
      () => refresh(subject, repositoryId, false),
      () => refresh(subject, repositoryId, true),
    )
  }, [client, subject, repositoryId, enabled])
}

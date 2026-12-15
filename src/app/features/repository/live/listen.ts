import { doc } from 'firebase/firestore'
import { watchChangeSignal } from '../../../../infrastructure/integrations/firebase/client/firestore/change-signal.browser'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser'
import { run } from '../../../../routes/functions/repository/insights/await-change.functions'
import type { Listen } from './registry'

/** Only protected or Rules-inexpressible audiences need a server listener. */
export const listen: Listen = (source, emit) => {
  const { id, channel } = source
  const controller = new AbortController()
  const { signal } = controller
  let since: string | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  function update(revision: string) {
    since = revision
    emit(revision)
  }
  async function follow(delay = 1000) {
    try {
      const active = () => !signal.aborted
      while (active()) {
        const result = await run({ data: { ...source, since }, signal })
        if (signal.aborted) return
        if (result.status !== 'ok') {
          emit(null)
          return
        }
        update(result.revision)
        delay = 1000
      }
    } catch {
      if (!signal.aborted) timer = setTimeout(() => void follow(Math.min(delay * 2, 30000)), delay)
    }
  }
  let detach: (() => void) | undefined
  if (channel === 'activity' || channel === 'traffic') void follow()
  else {
    const db = firebaseFirestore()
    const reference =
      channel === 'projects'
        ? doc(db, 'projectDirectoryChanges', id)
        : channel === 'repositories'
          ? doc(db, 'repositoryDirectoryChanges', id)
          : doc(db, 'repositories', id, 'changes', channel)
    detach = watchChangeSignal(reference, update, () => void follow())
  }
  return () => {
    controller.abort()
    clearTimeout(timer)
    detach?.()
  }
}

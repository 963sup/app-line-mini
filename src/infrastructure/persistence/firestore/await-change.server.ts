import type { Firestore } from 'firebase-admin/firestore'

/** Bound each server listener to the caller lifetime. Firestore emits the current
 * revision first, so changes during reconnection are not lost. */
export function awaitChange(
  db: Firestore,
  path: string,
  since: string | undefined,
  signal: AbortSignal,
) {
  const ref = db.doc(path)
  return new Promise<string>((resolve, reject) => {
    signal.throwIfAborted()
    let previous = since ?? ''
    const abort = () => finish(previous)
    const timer = setTimeout(() => finish(previous), 20_000)
    function finish(revision: string, error?: unknown) {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      stop()
      if (error) reject(error)
      else resolve(revision)
    }
    const stop = ref.onSnapshot(
      (snap) => {
        const at = snap.updateTime
        previous = at ? at.seconds + '.' + at.nanoseconds : ''
        if (previous !== since) finish(previous)
      },
      (error) => finish('', error),
    )
    signal.addEventListener('abort', abort, { once: true })
  })
}

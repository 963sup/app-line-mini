import { setTimeout as wait } from 'node:timers/promises'

/** Run one poll at a time. Stop between polls, allowing in-flight work to finish. */
export async function pollUntilStopped(
  poll: () => Promise<boolean>,
  signal: AbortSignal,
  idleMs: number,
) {
  const active = () => !signal.aborted
  while (active()) {
    const worked = await poll()
    if (!worked && !signal.aborted) await wait(idleMs)
  }
}

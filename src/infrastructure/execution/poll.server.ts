import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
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
    if (worked || signal.aborted) continue
    try {
      await wait(idleMs, undefined, { signal })
    } catch (error) {
      if (!active() && error instanceof Error && error.name === 'AbortError') return
      throw error
    }
  }
}

type MaintenanceJobs = {
  retryEvents: () => Promise<number>
  retryWorkflows: () => Promise<number>
  triggerWorkflows: () => Promise<number>
  processAppointments: () => Promise<number>
  retryDeletions: () => Promise<number>
  sendReminders: () => Promise<number>
  enqueueDigests: () => Promise<unknown>
  deliverNext: () => Promise<boolean>
}

async function runRepositoryJobs(jobs: MaintenanceJobs) {
  const [events, runs, due, appointments] = await Promise.all([
    jobs.retryEvents(),
    jobs.retryWorkflows(),
    jobs.triggerWorkflows(),
    jobs.processAppointments(),
  ])
  return events + runs + due + appointments
}

/** One cron invocation. Independent jobs own their transactions, eligibility and retries.
 * A rejected job aborts the drain. Reported failures still allow other work to progress.
 */
export async function runMaintenanceSweep(jobs: MaintenanceJobs) {
  const [repository, identity, reminders] = await Promise.all([
    runRepositoryJobs(jobs),
    jobs.retryDeletions(),
    jobs.sendReminders(),
  ])
  await jobs.enqueueDigests()
  for (let count = 0; count < 20; count++) {
    if (!(await jobs.deliverNext())) break
  }
  return repository + identity + reminders
}

export type LineJob = 'command' | 'reply' | 'outbox'

/** The entry point is supplied by the composition root so workers use the same wiring as the supervisor. */
export async function runLineWorkers(
  entry: string,
  ports: {
    processor: (job: LineJob) => () => Promise<boolean>
    retryFailed: (destination: string, eventId: string) => Promise<boolean>
  },
) {
  const retry = process.argv.indexOf('--retry-failed')
  if (retry >= 0) {
    const [destination, eventId] = process.argv.slice(retry + 1)
    if (!destination || !eventId || !(await ports.retryFailed(destination, eventId)))
      throw new Error('需要有效的 channel 與失敗事件 ID')
    process.exit(0)
  }
  async function run(job: LineJob) {
    const stop = new AbortController()
    parentPort!.once('message', () => stop.abort())
    const poll = ports.processor(job)
    try {
      await pollUntilStopped(poll, stop.signal, 250)
    } finally {
      parentPort!.close()
    }
  }

  if (!isMainThread) {
    await run(workerData.job)
  } else {
    // Commands, replies and deliveries advance independently.
    const jobs: Array<LineJob> = ['command', 'reply', 'outbox']
    const workers = jobs.map(
      (job) => new Worker(new URL(entry), { workerData: { job }, argv: process.argv.slice(2) }),
    )
    const stop = () => {
      for (const worker of workers) worker.postMessage('stop')
    }
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
    await Promise.all(
      workers.map(
        (worker) =>
          new Promise<void>((resolve) => {
            worker.on('error', (error) => {
              console.error(error)
              process.exitCode = 1
              stop()
            })
            worker.once('exit', (code) => {
              if (code) {
                process.exitCode = 1
                stop()
              }
              resolve()
            })
          }),
      ),
    )
  }
}

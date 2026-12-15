import { pollUntilStopped } from '../../../infrastructure/execution/poll.server.ts'
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import { openInbox } from '../../../infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { lineAccountRegistration } from '../line-identity/line-account-registration.server.ts'
import { lineJobProcessor } from './line-worker.server.ts'
import type { LineJob } from './line-worker.server.ts'

const retry = process.argv.indexOf('--retry-failed')
if (retry >= 0) {
  const [destination, eventId] = process.argv.slice(retry + 1)
  if (
    !destination ||
    !eventId ||
    !(await openInbox(adminFirestore()).retryFailed(destination, eventId))
  )
    throw new Error('需要有效的 channel 與失敗事件 ID')
  process.exit(0)
}
async function run(job: LineJob) {
  const stop = new AbortController()
  parentPort!.once('message', () => stop.abort())
  const poll = lineJobProcessor(job, job === 'command' ? lineAccountRegistration() : [])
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
    (job) =>
      new Worker(new URL(import.meta.url), { workerData: { job }, argv: process.argv.slice(2) }),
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

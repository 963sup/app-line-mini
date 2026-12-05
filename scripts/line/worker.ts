import { setTimeout as wait } from 'node:timers/promises'
import { platformInbox } from '../../src/integrations/line/messaging/delivery/enqueue.server.ts'
import { globSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  registeredEntries,
  type ChatRegistration,
} from '../../src/integrations/line/messaging/events/registrations.ts'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { lineAccountRegistration } from '../../src/composition/line-account-registration.server.ts'
import { botClient } from '../../src/integrations/line/api.server.ts'
import { processDelivery } from '../../src/integrations/line/messaging/delivery/outbox.server.ts'
import {
  processCommand,
  processReply,
  lineReply,
} from '../../src/integrations/line/messaging/delivery/reply.server.ts'

const mock = process.argv.includes('--mock')
if (mock) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099'
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080'
}
const retry = process.argv.indexOf('--retry-failed')
if (retry >= 0) {
  const [destination, eventId] = process.argv.slice(retry + 1)
  if (!destination || !eventId || !(await platformInbox().retryFailed(destination, eventId)))
    throw new Error('需要有效的 channel 與失敗事件 ID')
  process.exit(0)
}
type Job = 'command' | 'reply' | 'outbox'

async function run(job: Job) {
  Object.defineProperty(globalThis, '__LINE_LOCAL_MOCK__', { value: mock })
  let running = true
  parentPort!.once('message', () => {
    running = false
  })
  const modules: ChatRegistration[] = []
  if (job === 'command') {
    modules.push(...lineAccountRegistration(mock))
    for (const file of globSync('src/contexts/*/adapters/in/*.line.ts')) {
      modules.push(await import(pathToFileURL(resolve(file)).href))
    }
  }
  const entries = registeredEntries(modules, '', mock)
  let client: Awaited<ReturnType<typeof botClient>> | undefined
  const connection = async () => (client ??= await botClient())
  const inbox = platformInbox()
  const poll =
    job === 'command'
      ? () => processCommand(inbox, entries)
      : job === 'outbox'
        ? () => processDelivery(inbox.outbox, connection)
        : () =>
            processReply(inbox, async (token, message) =>
              lineReply(await connection())(token, message),
            )
  try {
    while (running) if (!(await poll())) await wait(250)
  } finally {
    parentPort!.close()
  }
}

if (!isMainThread) {
  await run(workerData.job)
} else {
  // Commands, replies and deliveries advance independently.
  const simulator =
    mock && !process.env.LINE_MOCK_PLATFORM_URL
      ? await (await import('../../mocks/line/simulator/line-api-simulator.ts')).startPlatform()
      : undefined
  if (simulator) process.env.LINE_MOCK_PLATFORM_URL = simulator.baseURL
  const jobs: Job[] = ['command', 'reply', 'outbox']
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
  await simulator?.close()
}

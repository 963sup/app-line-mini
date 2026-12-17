import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { openInbox } from '../../src/infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { pollUntilStopped } from '../../src/infrastructure/execution/poll.server.ts'

void test('Stopping an executor lets its current poll finish and prevents another claim', async () => {
  const stop = new AbortController()
  let finish!: () => void
  const inFlight = new Promise<void>((selectedResolve) => {
    finish = selectedResolve
  })
  let calls = 0
  const running = pollUntilStopped(
    async () => {
      calls++
      await inFlight
      return true
    },
    stop.signal,
    250,
  )
  stop.abort()
  finish()
  await running
  assert.equal(calls, 1)
})

for (const preview of [false, true]) {
  void test(
    preview
      ? 'Reply is delivered while a synchronous background command is blocked'
      : 'production inbound-only worker completes without Bot credentials',
    async (t) => {
      const cwd = mkdtempSync(join(tmpdir(), 'line-worker-'))
      t.after(() => rmSync(cwd, { recursive: true, force: true }))
      writeFileSync(
        join(cwd, 'observe.mjs'),
        `
      import { existsSync, writeFileSync } from 'node:fs'
      export function lineAccountRegistration() {
        return [{ operation: 'observe', event: 'follow', conversations: ['user'], publicReply: '',
          async onEvent() {
            writeFileSync('started', '')
            const signal = new Int32Array(new SharedArrayBuffer(4))
            while (!existsSync('release')) Atomics.wait(signal, 0, 0, 20)
          } }]
      }`,
      )
      const hooks = join(cwd, 'hooks.mjs')
      writeFileSync(
        hooks,
        `
        import { registerHooks } from 'node:module'
        registerHooks({
          resolve(specifier, context, next) {
            if (specifier.endsWith('/line-account-registration.server.ts'))
              return next(new URL('./observe.mjs', import.meta.url).href, context)
            return next(specifier, context)
          },
        })
      `,
      )
      const database = adminFirestore()
      const inbox = openInbox(database)
      const destination = preview ? 'worker-mock' : 'worker-production'
      const ref = (event: string) =>
        database.doc(
          'lineJobs/' +
            createHash('sha256')
              .update(JSON.stringify([destination, event]))
              .digest('hex'),
        )
      t.after(async () => {
        await Promise.all(['slow', 'urgent'].map((event) => ref(event).delete()))
      })
      await inbox.accept({
        destination,
        ignored: 0,
        jobs: [
          {
            eventId: 'slow',
            token: null,
            command: {
              kind: 'event',
              operation: 'observe',
              delivery: 'none',
              context: {
                eventId: 'slow',
                type: 'follow',
                conversation: 'user',
                sourceId: 'actor',
                destination,
              },
            },
          },
        ],
      })
      const env = { ...process.env, LINE_CHANNEL_ACCESS_TOKEN: '' }
      const worker = spawn(
        process.execPath,
        [
          '--import',
          hooks,
          ...(preview ? ['--import', resolve('mocks/line/start-simulator.ts')] : []),
          resolve('src/bootstrap/operations/line-messaging/line-worker-entry.server.ts'),
        ],
        { cwd, env, stdio: ['ignore', 'ignore', 'pipe'] },
      )
      let errors = ''
      worker.stderr.on('data', (chunk) => {
        errors += chunk
      })
      const stopped = once(worker, 'exit')
      async function until(check: () => boolean | Promise<boolean>) {
        const deadline = Date.now() + 10000
        while (!(await check())) {
          assert.ok(
            worker.exitCode === null && Date.now() < deadline,
            errors || 'worker did not make progress',
          )
          await wait(30)
        }
      }
      const state = (event: string) =>
        ref(event)
          .get()
          .then((snapshot) => snapshot.get('state'))
      try {
        await until(() => existsSync(join(cwd, 'started')))
        if (preview) {
          await inbox.accept({
            destination,
            ignored: 0,
            jobs: [
              { eventId: 'urgent', token: 'reply-token', message: { type: 'text', text: 'reply' } },
            ],
          })
          await until(async () => (await state('urgent')) === 'sent')
          assert.equal(await state('slow'), 'command')
        }
        writeFileSync(join(cwd, 'release'), '')
        await until(async () => (await state('slow')) === 'done')
      } finally {
        writeFileSync(join(cwd, 'release'), '')
        worker.kill('SIGTERM')
        await stopped
      }
    },
  )
}

void test('慢續租期間的心跳不排隊，停止僅等待正在執行的交易', async (t) => {
  const { leaseHeartbeat } =
    await import('../../src/infrastructure/messaging/command-bus/lease-heartbeat.server.ts')
  t.mock.timers.enable({ apis: ['setInterval'] })
  let release!: () => void
  const gate = new Promise<void>((selectedResolve) => {
    release = selectedResolve
  })
  let renewals = 0
  const stop = leaseHeartbeat(
    10,
    async () => {
      renewals++
      await gate
    },
    (error) => {
      throw error
    },
  )
  t.mock.timers.tick(10)
  await Promise.resolve()
  for (let i = 0; i < 5; i++) t.mock.timers.tick(10)
  const stopped = stop()
  release()
  await stopped
  t.mock.timers.tick(100)
  await stop()
  assert.equal(renewals, 1)
})

void test('停止立即中斷空閒等待，輪詢本身的例外仍須傳播', async () => {
  const stop = new AbortController()
  let calls = 0
  const running = pollUntilStopped(
    () => {
      calls++
      return Promise.resolve(false)
    },
    stop.signal,
    1000,
  )
  await wait(0)
  stop.abort()
  const timeout = new AbortController()
  try {
    assert.equal(
      await Promise.race([running, wait(500, 'timeout', { signal: timeout.signal })]),
      undefined,
    )
  } finally {
    timeout.abort()
  }
  assert.equal(calls, 1)
  const failure = new Error('poll failed')
  const controller = new AbortController()
  await assert.rejects(
    pollUntilStopped(
      () => {
        controller.abort()
        return Promise.reject(failure)
      },
      controller.signal,
      1,
    ),
    failure,
  )
})

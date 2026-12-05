import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { identityFirestore } from '../../src/integrations/firebase/admin/identity.server.ts'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { openInbox } from '../../src/integrations/line/messaging/inbox/inbox.server.ts'

for (const preview of [false, true]) {
  test(preview ? 'Reply is delivered while a synchronous background command is blocked' :
    'production inbound-only worker completes without Bot credentials', async t => {
    const cwd = mkdtempSync(join(tmpdir(), 'line-worker-'))
    t.after(() => rmSync(cwd, { recursive: true, force: true }))
    const adapters = join(cwd, 'src/contexts/test/adapters/in')
    mkdirSync(adapters, { recursive: true })
    writeFileSync(join(adapters, 'observe.line.ts'), `
      import { existsSync, writeFileSync } from 'node:fs'
      export const productionEnabled = true
      export function entry() {
        return { operation: 'observe', event: 'follow', conversations: ['user'], publicReply: '',
          async onEvent() {
            writeFileSync('started', '')
            const signal = new Int32Array(new SharedArrayBuffer(4))
            while (!existsSync('release')) Atomics.wait(signal, 0, 0, 20)
          } }
      }`)
    const database = identityFirestore()
    const inbox = openInbox(database)
    const destination = preview ? 'worker-mock' : 'worker-production'
    const ref = (event: string) => database.doc('lineJobs/' +
      createHash('sha256').update(JSON.stringify([destination, event])).digest('hex'))
    t.after(async () => { await Promise.all(['slow', 'urgent'].map(event => ref(event).delete())) })
    await inbox.accept({ destination, ignored: 0, jobs: [{ eventId: 'slow', token: null, command: {
      kind: 'event', operation: 'observe', delivery: 'none', context: { eventId: 'slow', type: 'follow',
        conversation: 'user', sourceId: 'actor', destination },
    } }] })
    const env = { ...process.env, LINE_CHANNEL_ACCESS_TOKEN: '' }
    const worker = spawn(process.execPath, [resolve('scripts/line/worker.ts'), ...(preview ? ['--mock'] : [])],
      { cwd, env, stdio: ['ignore', 'ignore', 'pipe'] })
    let errors = ''
    worker.stderr.on('data', chunk => { errors += chunk })
    const stopped = once(worker, 'exit')
    async function until(check: () => boolean | Promise<boolean>) {
      const deadline = Date.now() + 10000
      while (!(await check())) {
        assert.ok(worker.exitCode === null && Date.now() < deadline, errors || 'worker did not make progress')
        await wait(30)
      }
    }
    const state = (event: string) => ref(event).get().then(snapshot => snapshot.get('state'))
    try {
      await until(() => existsSync(join(cwd, 'started')))
      if (preview) {
        await inbox.accept({ destination, ignored: 0, jobs: [{ eventId: 'urgent', token: 'reply-token',
          message: { type: 'text', text: 'reply' } }] })
        await until(async () => await state('urgent') === 'sent')
        assert.equal(await state('slow'), 'command')
      }
      writeFileSync(join(cwd, 'release'), '')
      await until(async () => await state('slow') === 'done')
    } finally {
      writeFileSync(join(cwd, 'release'), '')
      worker.kill('SIGTERM')
      await stopped
    }
  })
}

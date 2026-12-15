import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { emulatorProject } from '../../src/infrastructure/integrations/firebase/emulators/address.ts'
import { adminApp } from '../../src/infrastructure/integrations/firebase-admin/app.server.ts'
import '../../mocks/firebase/require-emulators.ts'
import { retryRepositoryEvents } from '../../src/bootstrap/operations/repository-events/retry-repository-events.server.ts'

void test('排程拒絕未授權呼叫，空佇列重送可重複完成', async (t) => {
  // The sweep must see an empty queue even while other test processes stage deletions.
  const isolated = initializeApp(
    { projectId: 'demo-cron-' + randomUUID().slice(0, 8) },
    'admin-' + emulatorProject,
  )
  t.after(() => deleteApp(isolated))
  assert.equal(adminApp(), isolated)
  const secret = 'local-test-cron-secret'
  const original = process.env.CRON_SECRET
  process.env.CRON_SECRET = secret
  t.after(() => {
    if (original === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = original
  })
  const url = 'http://localhost/api/internal/retry-repository-events'
  const denied = await retryRepositoryEvents(new Request(url))
  assert.equal(denied.status, 401)
  assert.equal(denied.headers.get('cache-control'), 'no-store')
  for (let run = 0; run < 2; run++) {
    const accepted = await retryRepositoryEvents(
      new Request(url, { headers: { authorization: 'Bearer ' + secret } }),
    )
    assert.equal(accepted.status, 200)
    assert.equal(accepted.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await accepted.json(), { failed: 0 })
  }
})

import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import test from 'node:test'
import { firebaseServerEnvironment } from '../../src/infrastructure/integrations/firebase-admin/environment.server.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { claimTelegramUpdate } from '../../src/infrastructure/integrations/firebase-admin/firestore/telegram-receipt.server.ts'

void test('Telegram receipts reserve one attempt per bot and update under contention', async () => {
  assert.equal(firebaseServerEnvironment().mode, 'emulator')
  const id = randomInt(1, 2 ** 40)
  const receipts = adminFirestore().collection('telegramUpdateReceipts')
  const keys = ['123-' + id, '456-' + id, '123-' + (id + 1)]
  try {
    const results = await Promise.all(
      Array.from({ length: 8 }, () => claimTelegramUpdate('123', id)),
    )
    assert.equal(results.filter(Boolean).length, 1)
    assert.equal(await claimTelegramUpdate('456', id), true)
    assert.equal(await claimTelegramUpdate('123', id + 1), true)
    assert.equal(await claimTelegramUpdate('123', id), false)
    for (const key of keys) {
      const snapshot = await receipts.doc(key).get()
      assert.deepEqual(Object.keys(snapshot.data() ?? {}), ['expiresAt'])
      assert.ok(snapshot.get('expiresAt').toMillis() > Date.now())
    }
  } finally {
    await Promise.all(keys.map((key) => receipts.doc(key).delete()))
  }
})

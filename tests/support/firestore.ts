import { Firestore } from 'firebase-admin/firestore'
import type { TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

export function firestoreTest(t: TestContext) {
  assert.equal(
    process.env.FIRESTORE_EMULATOR_HOST,
    '127.0.0.1:8080',
    '需要執行隔離的 Firestore Emulator',
  )
  const database = new Firestore({ projectId: 'demo-test-' + randomBytes(9).toString('hex') })
  t.after(() => database.terminate())
  return database
}

import assert from 'node:assert/strict'
import test from 'node:test'
import * as server from '../../src/infrastructure/index.server.ts'
import * as firestore from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import * as scope from '../../src/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import * as work from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'

void test('Infrastructure exposes all server platforms and retains Firestore compatibility', () => {
  assert.deepEqual(Object.keys(server).sort(), [
    'adminFirestore',
    'cwa',
    'firebaseAdmin',
    'firestoreTransaction',
    'firestoreUnitOfWork',
    'googleMaps',
    'line',
    'openai',
    'readFirestoreSnapshot',
    'telegram',
    'withFirestoreTransactionScope',
  ])
  assert.equal(typeof server.cwa.forecast, 'function')
  assert.equal(server.firebaseAdmin.adminFirestore, firestore.adminFirestore)
  assert.equal(server.adminFirestore, firestore.adminFirestore)
  assert.equal(server.firestoreTransaction, scope.firestoreTransaction)
  assert.equal(server.withFirestoreTransactionScope, scope.withFirestoreTransactionScope)
  assert.equal(server.firestoreUnitOfWork, work.firestoreUnitOfWork)
  assert.equal(server.readFirestoreSnapshot, work.readFirestoreSnapshot)
  assert.equal(typeof server.googleMaps.geocodeSite, 'function')
  assert.equal(typeof server.line.lineVerifier, 'function')
  assert.equal(typeof server.openai.summarizeWithOpenAI, 'function')
})

void test('Telegram bot client creation isolates credentials and does not start or initialize', () => {
  const a = server.telegram.createTelegramBot('123:fixture-A')
  const b = server.telegram.createTelegramBot('456:fixture-B')
  assert.notEqual(a, b)
  assert.equal(a.token, '123:fixture-A')
  assert.equal(b.token, '456:fixture-B')
  for (const bot of [a, b]) {
    assert.equal(bot.isInited(), false)
    assert.equal(bot.isRunning(), false)
  }
})

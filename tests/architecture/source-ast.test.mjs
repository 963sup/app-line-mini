import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSync } from 'vite'
import {
  checkBootstrapTransactionBoundary,
  checkPersistenceTransactionBoundary,
  checkProviderHttpBoundary,
  scanSdkCalls,
} from './architecture.ts'
import { checkFirestoreIndex, firestoreIndexes } from './firestore-indexes.ts'
import { literalQueryKeys } from './context-boundaries.ts'
import { isNamedReexportsOnly, loadingBoundaryViolation, references } from './module-graph.ts'

void test('AST 辨識直接拼寫的 Query Key 前綴', () => {
  const source = [
    "cache.invalidateQueries({ queryKey: ['repository.issues', subject] })",
    "cache.invalidateQueries({ 'queryKey': ['project.list', subject] })",
    'cache.invalidateQueries({ queryKey: repositoryKeys.issueActor(subject) })',
    "const options = { queryKey: [...projectKeys.ownerScope(subject), 'detail'] }",
  ].join('\n')
  const { program } = parseSync('queries.ts', source)
  assert.deepEqual(
    [...literalQueryKeys(program)].map(({ prefix }) => prefix),
    ['repository.issues', 'project.list'],
  )
})

void test('AST 辨識純再匯出入口', () => {
  const parse = (source) => parseSync('adapter.ts', source).program
  assert.equal(isNamedReexportsOnly(parse('export { save } from "./store"')), true)
  assert.equal(isNamedReexportsOnly(parse('export * as store from "./store"')), true)
  assert.equal(isNamedReexportsOnly(parse('export * from "./store"')), false)
  assert.equal(
    isNamedReexportsOnly(parse('import { save } from "./store"; export { save }')),
    false,
  )
})

void test('AST 區分型別依賴、執行時載入與再匯出', () => {
  const source = [
    "import { type A } from './a'",
    "import { type B, run } from './b'",
    "export type { C } from './c'",
    "await import('./d')",
  ].join('\n')
  const { program } = parseSync('entry.ts', source)
  assert.deepEqual(
    [...references(program)].map(({ value, kind, typeOnly }) => [value, kind, !!typeOnly]),
    [
      ['./a', 'ImportDeclaration', true],
      ['./b', 'ImportDeclaration', false],
      ['./c', 'ExportNamedDeclaration', true],
      ['./d', 'ImportExpression', false],
    ],
  )
})

void test('AST 保留架構驗收所需的 Firestore 集合與來源位置', () => {
  const source = [
    "import { getFirestore as store, type Firestore, type Transaction } from 'firebase-admin/firestore'",
    'function write(db: Firestore, transaction: Transaction) {',
    "  transaction.delete(db.collection('projects').doc('p'))",
    '  const batch = db.batch()',
    "  const profile = db.collection('users').doc('u')",
    '  batch.set(profile, {})',
    '}',
    "store(app).collection('users')",
  ].join('\n')
  const calls = scanSdkCalls(parseSync('adapter.ts', source), source)
  assert.ok(
    calls.some(
      ({ api, line, resourcePath }) =>
        api === 'collection' && line === 3 && resourcePath?.[0] === 'projects',
    ),
  )
  assert.ok(
    calls.some(
      ({ api, line, resourcePath }) =>
        api === 'collection' && line === 8 && resourcePath?.[0] === 'users',
    ),
  )
  assert.deepEqual(
    calls
      .filter(({ api }) => api === 'delete' || api === 'set')
      .map(({ api, line, resourcePath }) => ({
        api,
        line,
        resourcePath,
      })),
    [
      { api: 'delete', line: 3, resourcePath: ['projects', 'p'] },
      { api: 'set', line: 6, resourcePath: ['users', 'u'] },
    ],
  )
})

void test('交易範圍的解構別名與成員保留 Firestore 所有權，遮蔽名稱不誤判', () => {
  const source = [
    "import { firestoreTransaction as unwrap } from './firebase-admin/firestore/transaction-scope.server.ts'",
    'const handles = unwrap(scope)',
    'const {db: database, transaction: tx} = handles',
    "tx.delete(database.collection('notificationThreads').doc('n'))",
    "handles.db.collection('repositorySubscriptions')",
    "function unrelated(unwrap) { const {db} = unwrap(scope); db.collection('local') }",
  ].join('\n')
  const calls = scanSdkCalls(parseSync('operation.ts', source), source)
  assert.deepEqual(
    calls.filter((c) => c.api === 'collection').map((c) => c.resourcePath),
    [['notificationThreads'], ['repositorySubscriptions']],
  )
  assert.deepEqual(calls.find((c) => c.api === 'delete')?.resourcePath, [
    'notificationThreads',
    'n',
  ])
})

void test('Bootstrap 原生交易基線只允許既有接線，移除時必須收斂', () => {
  const source = [
    "import { adminFirestore as firestore } from './firebase-admin/firestore/firestore.server.ts'",
    "import { withFirestoreTransactionScope as bind } from './firebase-admin/firestore/transaction-scope.server.ts'",
    'function legacy(db = firestore()) {',
    "  const alias = db; return alias['runTransaction'](tx => bind(db, tx, scope => scope))",
    '}',
  ].join('\n')
  const calls = scanSdkCalls(parseSync('legacy.ts', source), source)
  assert.ok(calls.some(({ api, line }) => api === 'runTransaction' && line === 4))
  assert.ok(calls.some(({ api, line }) => api === 'withFirestoreTransactionScope' && line === 4))
  const path = 'bootstrap/operations/example/example.server.ts'
  assert.throws(
    () => checkBootstrapTransactionBoundary(path, calls, 0),
    /原生交易應由共用 UnitOfWork/,
  )
  assert.throws(() => checkBootstrapTransactionBoundary(path, calls, 1), /禁止新增/)
  checkBootstrapTransactionBoundary(path, calls, 2)
  // Moving both imports to the named entry must not erase either native operation.
  const viaEntry = source.replaceAll(
    /\.\/firebase-admin\/firestore\/[^']+/g,
    '@/infrastructure/index.server.ts',
  )
  const entryCalls = scanSdkCalls(parseSync('entry.ts', viaEntry), viaEntry)
  checkBootstrapTransactionBoundary(path, entryCalls, 2)
  assert.throws(() => checkBootstrapTransactionBoundary(path, entryCalls, 1), /禁止新增/)
  const migrated = 'function operate(unitOfWork) { return unitOfWork.run(async scope => scope) }'
  const neutral = scanSdkCalls(parseSync('migrated.ts', migrated), migrated)
  checkBootstrapTransactionBoundary(path, neutral, 0)
  assert.throws(() => checkBootstrapTransactionBoundary(path, neutral, 2), /移除遷移基線/)
  // The native runner belongs in Integration; unrelated methods with the same name are not banned.
  checkBootstrapTransactionBoundary(
    'infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts',
    calls,
    0,
  )
  const unrelated = 'function other(db) { return db.runTransaction() }'
  checkBootstrapTransactionBoundary(
    path,
    scanSdkCalls(parseSync('other.ts', unrelated), unrelated),
    0,
  )
})

void test('Firebase Admin provider namespace preserves native transaction and collection checks', () => {
  for (const [entry, receiver] of [
    ["import { firebaseAdmin as admin } from '@/infrastructure/index.server.ts'", 'admin'],
    ["import * as infra from '@/infrastructure/index.server.ts'", 'infra.firebaseAdmin'],
    [
      "import * as admin from '@/infrastructure/integrations/firebase-admin/index.server.ts'",
      'admin',
    ],
  ]) {
    const source = [
      entry,
      `const db = ${receiver}.adminFirestore()`,
      "db.collection('notificationThreads').doc('n').delete()",
      "db.runTransaction(tx => tx.delete(db.collection('notificationThreads').doc('n')))",
    ].join('\n')
    const calls = scanSdkCalls(parseSync('entry.ts', source), source)
    assert.ok(
      calls.some((c) => c.api === 'collection' && c.resourcePath?.[0] === 'notificationThreads'),
    )
    assert.throws(
      () => checkBootstrapTransactionBoundary('bootstrap/example.server.ts', calls, 0),
      /原生交易/,
    )
  }
})

void test('loading boundary rejects transitive static capability imports, not deferred or transport leaves', () => {
  const graph = new Map([
    ['shell', new Set(['barrel', 'rpc'])],
    ['barrel', new Set(['form'])],
    ['rpc', new Set(['server'])],
  ])
  assert.deepEqual(
    loadingBoundaryViolation('shell', graph, (name) => name === 'form'),
    ['shell', 'barrel', 'form'],
  )
  assert.equal(
    loadingBoundaryViolation(
      'shell',
      graph,
      (name) => name === 'server',
      (name) => name === 'rpc',
    ),
    undefined,
  )
  const source =
    "import type { A } from './type'; const x = import('./deferred'); import { run } from './immediate'"
  const edges = [...references(parseSync('entry.ts', source).program)].filter(
    (ref) => !ref.typeOnly && ref.kind !== 'ImportExpression',
  )
  assert.deepEqual(
    edges.map((ref) => ref.value),
    ['./immediate'],
  )
})

void test('provider HTTP boundary rejects direct fetch without banning SDK clients or browser fetch', () => {
  const provider = 'infrastructure/integrations/line/login/profile.server.ts'
  for (const expression of ['fetch(url)', 'globalThis.fetch(url)', "global['fetch'](url)"])
    assert.throws(
      () => checkProviderHttpBoundary(parseSync('provider.ts', expression).program, provider),
      /provider HTTP/,
    )
  for (const expression of ['upstream(url)', 'client.pushMessage(request, key)'])
    assert.doesNotThrow(() =>
      checkProviderHttpBoundary(parseSync('provider.ts', expression).program, provider),
    )
  assert.doesNotThrow(() =>
    checkProviderHttpBoundary(
      parseSync('browser.ts', 'fetch(url)').program,
      'infrastructure/integrations/provider/client.browser.ts',
    ),
  )
})

void test('canonical persistence transaction keeps native collection ownership and rejects bypass', () => {
  const source = [
    "import type { Firestore } from 'firebase-admin/firestore'",
    "import { runFirestoreTransaction as execute } from './firebase-admin/firestore/unit-of-work.server.ts'",
    "function write(db: Firestore) { const ref = db.collection('owned').doc('item'); return execute(db, async tx => { tx.update(ref, { value: 1 }); await tx.get(ref) }) }",
  ].join('\n')
  const path = 'infrastructure/persistence/example/firestore/adapter.server.ts'
  const calls = scanSdkCalls(parseSync('adapter.ts', source), source)
  assert.deepEqual(
    calls.filter((c) => c.api === 'update' || c.api === 'get').map((c) => c.resourcePath),
    [
      ['owned', 'item'],
      ['owned', 'item'],
    ],
  )
  checkPersistenceTransactionBoundary(path, calls)
  assert.throws(
    () => checkPersistenceTransactionBoundary('bootstrap/operations/example.server.ts', calls),
    /Native executor belongs/,
  )
  const legacy = source.replace('execute(db, async tx', 'db.runTransaction(async tx')
  assert.throws(
    () =>
      checkPersistenceTransactionBoundary(
        path,
        scanSdkCalls(parseSync('legacy.ts', legacy), legacy),
      ),
    /Persistence native transaction/,
  )
})

void test('Firestore 查詢需符合集合範圍、等值前綴及排序方向，日期範圍預設升冪', () => {
  const source = `
    import type { Firestore, Transaction } from 'firebase-admin/firestore'
    function read(db: Firestore, tx: Transaction) {
      const records = db.collection('parents').doc(id).collection('records')
      let visible = user ? records.where('owner', '==', user) : records
      if (from) visible = visible.where('time', '>=', from)
      tx.get(visible.orderBy('time', 'desc').select('time'))
      visible.limit(10).get()
      records.where('owner', '==', user).where('state', '==', 'open').get()
      records.orderBy('time').get()
    }`
  const reads = scanSdkCalls(parseSync('adapter.ts', source), source).filter((call) => call.query)
  assert.equal(reads.length, 4)
  const check = (read, indexes) =>
    checkFirestoreIndex(indexes, read.resourcePath.at(-1), read.query, 'adapter.ts:' + read.line)
  const index = {
    collectionGroup: 'records',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'owner', order: 'ASCENDING' },
      { fieldPath: 'time', order: 'DESCENDING' },
    ],
  }
  check(reads[0], [index])
  assert.throws(() => check(reads[0], []), /adapter.ts:7 .*records .*owner, time DESCENDING/)
  assert.throws(() => check(reads[0], [{ ...index, queryScope: 'COLLECTION_GROUP' }]), /records/)
  assert.throws(
    () => check(reads[0], [{ ...index, fields: [...index.fields].reverse() }]),
    /records/,
  )
  assert.throws(() => check(reads[1], [index]), /time ASCENDING/)
  check(reads[2], [])
  check(reads[3], [])
})

void test('通知收件匣的動態篩選與兩種排序均有部署索引', () => {
  const indexes = firestoreIndexes('.')
  // Subscription queries ignore unread. Other views filter by done or saved.
  for (const repository of [[], ['repositoryId']])
    for (const view of [['subscribed'], ['saved'], ['saved', 'read'], ['done'], ['done', 'read']])
      for (const mode of ['asc', 'desc']) {
        const fields = ['recipientId', ...repository, ...view]
        checkFirestoreIndex(
          indexes,
          'notificationThreads',
          [
            ...fields.map((field) => ({ method: 'where', field, mode: '==' })),
            { method: 'orderBy', field: 'occurredAt', mode },
          ],
          'repository/inbox',
        )
      }
})

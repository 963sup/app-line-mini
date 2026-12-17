import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSync } from 'vite'
import {
  checkProviderHttpBoundary,
  checkTransactionBoundary,
  scanSdkCalls,
} from './architecture.ts'
import { checkFirestoreIndex, firestoreIndexes } from './firestore-indexes.ts'
import { literalQueryKeys } from './context-boundaries.ts'
import { isNamedReexportsOnly, loadingBoundaryViolation, references } from './module-graph.ts'

void test('AST 辨識直接拼寫的 Query Key 前綴', () => {
  const source = [
    "cache.invalidateQueries({ queryKey: ['repository.issues', subject] })",
    "cache.invalidateQueries({ 'queryKey': ['project.list', subject] })",
    'cache.invalidateQueries({ queryKey: repositoryKeys.issueScope(subject, ownerId) })',
    "const options = { queryKey: [...projectKeys.ownerScope(subject), 'detail'] }",
  ].join('\n')
  const { program } = parseSync('queries.ts', source)
  assert.deepEqual(
    [...literalQueryKeys(program)].map(({ prefix }) => prefix),
    ['repository.issues', 'project.list'],
  )
})

void test('共用重讀辨識直接寫入的字面鍵，保留來源工廠與其他模組同名函式', () => {
  const { program } = parseSync(
    'read.ts',
    [
      "import {refreshFamilies as reload, refreshSources} from '../../query/refresh.ts'",
      "import {refreshFamilies} from './local'",
      "reload(client, [['finance.budget', subject], projectKeys.list(subject, id)])",
      "refreshSources(client, [['repository.issues', subject], [...scope, 'rows']])",
      "refreshFamilies(client, [['unrelated', subject]])",
    ].join('\n'),
  )
  assert.deepEqual(
    [...literalQueryKeys(program)].map(({ prefix }) => prefix),
    ['finance.budget', 'repository.issues'],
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

void test('Bootstrap 不可直接讀寫來源集合，包含 ReturnType 的 Admin Provider 與既有文件引用', () => {
  const source = [
    "import type { adminFirestore as store } from '@/infrastructure/index.server.ts'",
    "import { firestoreTransaction as unwrap } from '@/infrastructure/index.server.ts'",
    'async function read(db: ReturnType<typeof store>, scope) {',
    '  const { transaction } = unwrap(scope)',
    "  return transaction.get(db.collection('repositories').doc('r').collection('events').doc('e'))",
    '}',
  ].join('\n')
  const calls = scanSdkCalls(parseSync('entry.ts', source), source)
  assert.deepEqual(calls.find((c) => c.api === 'get')?.resourcePath, [
    'repositories',
    'r',
    'events',
    'e',
  ])
  const path = 'bootstrap/operations/repository/line-private-activity.server.ts'
  assert.throws(() => checkTransactionBoundary(path, calls), /集合與文件讀寫應經來源持久化 Adapter/)
  checkTransactionBoundary(
    'infrastructure/persistence/repository/firestore/activity.server.ts',
    calls,
  )

  // Literal computed access to an existing handle must preserve ownership too.
  for (const body of [
    "const h = unwrap(scope); const db = h['db']; return h['transaction'].get(db.collection('repositories').doc('r'))",
    "const {['db']: db, ['transaction']: tx} = unwrap(scope); return tx.get(db.collection('repositories').doc('r'))",
    "const {'db': db, 'transaction': tx} = unwrap(scope); return tx.get(db.collection('repositories').doc('r'))",
  ]) {
    const code =
      "import { firestoreTransaction as unwrap } from '@/infrastructure/index.server.ts'; function read(scope) { " +
      body +
      ' }'
    const computed = scanSdkCalls(parseSync('computed.ts', code), code)
    assert.deepEqual(computed.find((c) => c.api === 'get')?.resourcePath, ['repositories', 'r'])
    assert.throws(
      () => checkTransactionBoundary(path, computed),
      /集合與文件讀寫應經來源持久化 Adapter/,
    )
  }

  // Passing a document reference does not make a native read/write part of composition.
  const direct = [
    "import { firestoreTransaction as unwrap } from '@/infrastructure/index.server.ts'",
    'function read(scope, ref) { return unwrap(scope).transaction.get(ref) }',
    'function write(scope, ref) { return unwrap(scope).transaction.update(ref, {}) }',
  ].join('\n')
  const native = scanSdkCalls(parseSync('direct.ts', direct), direct)
  for (const api of ['get', 'update']) {
    assert.ok(native.some((c) => c.api === api && !c.resourcePath))
    assert.throws(
      () =>
        checkTransactionBoundary(
          path,
          native.filter((c) => c.api === api),
        ),
      /集合與文件讀寫應經來源持久化 Adapter/,
    )
  }

  // Even forwarding an unwrapped handle violates the migrated entry's scope boundary.
  const composed = [
    "import { firestoreTransaction as unwrap } from '@/infrastructure/index.server.ts'",
    'function compose(scope, load) { const { db, transaction } = unwrap(scope); return load(db, transaction) }',
    "function unrelated(db) { return db.collection('local').get() }",
  ].join('\n')
  const forwarded = scanSdkCalls(parseSync('compose.ts', composed), composed)
  assert.throws(() => checkTransactionBoundary(path, forwarded), /opaque TransactionScope/)
  checkTransactionBoundary(
    'infrastructure/persistence/repository/firestore/activity.server.ts',
    forwarded,
  )
})

void test('Bootstrap 不可直接開原生交易或重建交易範圍，別名與轉匯出亦受限', () => {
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
  assert.throws(() => checkTransactionBoundary(path, calls), /原生交易應由共用 UnitOfWork/)
  assert.throws(
    () =>
      checkTransactionBoundary(
        path,
        calls.filter((c) => c.api === 'withFirestoreTransactionScope'),
      ),
    /交易範圍/,
  )
  // Moving both imports to the named entry must not erase either native operation.
  const viaEntry = source.replaceAll(
    /\.\/firebase-admin\/firestore\/[^']+/g,
    '@/infrastructure/index.server.ts',
  )
  const entryCalls = scanSdkCalls(parseSync('entry.ts', viaEntry), viaEntry)
  assert.throws(() => checkTransactionBoundary(path, entryCalls), /原生交易/)
  assert.throws(
    () =>
      checkTransactionBoundary(
        path,
        entryCalls.filter((c) => c.api === 'withFirestoreTransactionScope'),
      ),
    /交易範圍/,
  )
  const migrated = 'function operate(unitOfWork) { return unitOfWork.run(async scope => scope) }'
  const neutral = scanSdkCalls(parseSync('migrated.ts', migrated), migrated)
  checkTransactionBoundary(path, neutral)
  for (const area of ['persistence', 'integrations/line', 'messaging']) {
    assert.throws(
      () => checkTransactionBoundary('infrastructure/' + area + '/example.server.ts', calls),
      /原生交易/,
    )
  }
  // The native runner belongs in Integration; unrelated methods with the same name are not banned.
  checkTransactionBoundary(
    'infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts',
    calls,
  )
  const unrelated = 'function other(db) { return db.runTransaction() }'
  checkTransactionBoundary(path, scanSdkCalls(parseSync('other.ts', unrelated), unrelated))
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
    assert.throws(() => checkTransactionBoundary('bootstrap/example.server.ts', calls), /原生交易/)
  }
})

void test('loading boundary rejects transitive static capability imports, not deferred or transport leaves', () => {
  const graph = new Map([
    ['shell', new Set(['barrel', 'rpc'])],
    ['barrel', new Set(['form'])],
    ['rpc', new Set(['server'])],
  ])
  assert.deepEqual(
    loadingBoundaryViolation(['safe', 'shell'], graph, (name) => name === 'form'),
    ['shell', 'barrel', 'form'],
  )
  assert.equal(
    loadingBoundaryViolation(
      ['shell'],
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
  const namespaced = source
    .replace('{ runFirestoreTransaction as execute }', '* as store')
    .replace('execute(db,', "store['runFirestoreTransaction'](db,")
  for (const adapter of [source, namespaced]) {
    const calls = scanSdkCalls(parseSync('adapter.ts', adapter), adapter)
    assert.deepEqual(
      calls.filter((c) => c.api === 'update' || c.api === 'get').map((c) => c.resourcePath),
      [
        ['owned', 'item'],
        ['owned', 'item'],
      ],
    )
    checkTransactionBoundary(path, calls)
    assert.throws(
      () => checkTransactionBoundary('bootstrap/operations/example.server.ts', calls),
      /Native executor belongs/,
    )
  }
  const legacy = source.replace('execute(db, async tx', 'db.runTransaction(async tx')
  assert.throws(
    () => checkTransactionBoundary(path, scanSdkCalls(parseSync('legacy.ts', legacy), legacy)),
    /原生交易/,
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

void test('所有 Bootstrap 組裝只傳遞 opaque scope，具名 Adapter 才解開原生交易', () => {
  const path = 'bootstrap/operations/line-messaging/line-group-interaction.server.ts'
  for (const module of [
    '@/infrastructure/index.server.ts',
    './firebase-admin/firestore/transaction-scope.server.ts',
  ]) {
    const input = "import { firestoreTransaction as handles } from '" + module + "'; handles(scope)"
    const calls = scanSdkCalls(parseSync('entry.ts', input), input)
    for (const entry of [
      path,
      'bootstrap/dependencies/account/firestore/list-my-accounts.server.ts',
      'bootstrap/operations/new-scope/another.server.ts',
      'bootstrap/events/repository-event-bus.server.ts',
      'bootstrap/operations/line-messaging/archive-line-attachment.server.ts',
      'bootstrap/operations/line-messaging/conversation-tools.server.ts',
      'bootstrap/operations/line-messaging/conversation-digest.server.ts',
      'bootstrap/operations/repository/activity.server.ts',
      'bootstrap/operations/repository/actions/human-action.server.ts',
      'bootstrap/operations/repository/line-private-activity.server.ts',
      'bootstrap/operations/resource/human/access.server.ts',
      'bootstrap/operations/finance/expense-claim.server.ts',
      'bootstrap/operations/content/announcement.server.ts',
      'bootstrap/operations/content/file/read-file-reference.server.ts',
    ])
      assert.throws(() => checkTransactionBoundary(entry, calls), /opaque TransactionScope/)
    checkTransactionBoundary(
      'infrastructure/persistence/iam/firestore/line-group-bindings.server.ts',
      calls,
    )
  }
  const valid =
    "import { bindingSettingsInScope } from './adapter.ts'; bindingSettingsInScope(scope)"
  checkTransactionBoundary(path, scanSdkCalls(parseSync('entry.ts', valid), valid))
})

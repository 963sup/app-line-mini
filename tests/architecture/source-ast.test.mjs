import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSync } from 'vite'
import { isReexportsOnly, scanSdkCalls } from './architecture.ts'
import { literalQueryKeys } from './context-boundaries.ts'
import { references } from './module-graph.ts'

test('AST 辨識直接拼寫的 Query Key 前綴', () => {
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

test('AST 辨識純再匯出入口', () => {
  const parse = (source) => parseSync('adapter.ts', source).program
  assert.equal(isReexportsOnly(parse('export { save } from "./store"')), true)
  assert.equal(isReexportsOnly(parse('import { save } from "./store"; export { save }')), false)
})

test('AST 區分型別依賴、執行時載入與再匯出', () => {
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

test('AST 保留架構驗收所需的 Firestore 集合與來源位置', () => {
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

test('交易範圍的解構別名與成員保留 Firestore 所有權，遮蔽名稱不誤判', () => {
  const source = [
    "import { firestoreTransaction as unwrap } from './firebase/admin/firestore/transaction-scope.server.ts'",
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

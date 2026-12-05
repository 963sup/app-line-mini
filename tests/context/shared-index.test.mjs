import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { buildCatalog } from '../../scripts/context/catalog.mjs'
import { moduleIndex, scanModule } from '../../scripts/context/module-index.ts'
import { inspectSource, queryCatalog, traceImports } from '../../scripts/context/source-index.mjs'

test('AST 保留再匯出與型別，移動來源時重新解析既有匯入', () => {
  const source = 'import type { Shape } from "./store"; export { save } from "./store"'
  const syntax = scanModule('page.ts', source)
  assert.deepEqual(syntax.exports, ['save'])
  assert.ok(syntax.imports.some(({ bindings }) => bindings?.some((item) => item.typeOnly)))
  const byPath = new Map([['page.ts', syntax]])
  assert.equal(moduleIndex(['page.ts', 'store.ts'], byPath).get('page.ts')[0].target, 'store.ts')
  assert.equal(
    moduleIndex(['page.ts', 'store/index.ts'], byPath).get('page.ts')[0].target,
    'store/index.ts',
  )
  assert.equal(moduleIndex(['page.ts'], byPath).get('page.ts')[0].target, null)
})

test('以 SDK 呼叫連接集合與本地規則，並保留來源與 AGENTS 繼承', (t) => {
  const stage = mkdtempSync(join(tmpdir(), 'shared-index-'))
  t.after(() => rmSync(stage, { recursive: true, force: true }))
  const dir = 'src/integrations/firebase'
  mkdirSync(join(stage, dir), { recursive: true })
  const config = dir + '/firebase.local.json'
  const rules = dir + '/firestore.local.rules'
  const indexes = dir + '/firestore.indexes.json'
  writeFileSync(
    join(stage, config),
    JSON.stringify({
      firestore: { rules: 'firestore.local.rules', indexes: 'firestore.indexes.json' },
    }),
  )
  writeFileSync(
    join(stage, rules),
    [
      'service cloud.firestore {',
      '  // match /fake/{doc} {',
      '  match /databases/{database}/documents {',
      '    match /users/{uid} {',
      '      match /projects/{project} {',
      '        allow get: if request.auth.uid == uid;',
      '      }',
      '    }',
      '  }',
      '}',
    ].join('\n'),
  )
  writeFileSync(
    join(stage, indexes),
    JSON.stringify({ indexes: [{ collectionGroup: 'projects' }] }),
  )
  const path = dir + '/sample.ts'
  const syntax = scanModule(
    path,
    `
    import { collection as coll, onSnapshot } from 'firebase/firestore'
    import { getFirestore } from 'firebase-admin/firestore'
    import { getAuth } from 'firebase-admin/auth'
    onSnapshot(coll(db, 'users', uid, 'projects'), render)
    coll(db, 'users', uid, 'projects')
    getFirestore(app).runTransaction(write)
    getFirestore(app).collection('users')
    getAuth(app).verifySessionCookie(session)
  `,
  )
  const parent = dir + '/AGENTS.md'
  const files = new Map([
    ...['AGENTS.md', parent, config, rules, indexes].map((path) => [path, {}]),
    [path, { syntax }],
  ])
  const catalog = buildCatalog(stage, { sourceSha256: 'fixture' }, files)
  assert.equal(catalog.provenance, 'fixture')
  assert.equal(catalog.guides[parent], 'AGENTS.md')
  assert.equal(catalog.resources[0].collection, '/users/{dynamic}/projects')
  assert.ok(catalog.resources.some(({ collection }) => collection === '/users'))
  writeFileSync(join(stage, 'context-catalog.json'), JSON.stringify(catalog))
  const projects = queryCatalog(stage, '/users/{dynamic}/projects')
  assert.equal(projects.total, 2)
  assert.equal(projects.ruleCandidates.length, 1)
  assert.deepEqual(projects.ruleCandidates[0].environments, ['emulator'])
  assert.equal(projects.ruleCandidates[0].line, 5)
  assert.equal(projects.indexCandidates[0].path, indexes)
  assert.equal(projects.indexCandidates[0].pointer, '/indexes/0')
  assert.equal(queryCatalog(stage, '/users/{dynamic}/projects', 'tests').total, 0)
  assert.equal(queryCatalog(stage, '/users/{dynamic}/projects', dir).total, 2)
  assert.equal(
    catalog.rules.some(({ pattern }) => pattern.startsWith('/fake/')),
    false,
  )
  assert.ok(catalog.capabilities['firebase/firestore'].some(({ api }) => api === 'runTransaction'))
  assert.ok(catalog.capabilities['firebase/auth'].some(({ api }) => api === 'verifySessionCookie'))
})

test('沿正式路由與匯出追到 SDK，型別依賴只在明確選用時加入', (t) => {
  const stage = mkdtempSync(join(tmpdir(), 'shared-index-'))
  t.after(() => rmSync(stage, { recursive: true, force: true }))
  const sources = new Map([
    [
      'route.ts',
      `import { createFileRoute } from '@tanstack/react-router'
      import type { Result } from './snapshot'
      type External = import('./type-only').External
      import { watch } from './public'
      createFileRoute('/work')({ component: watch })`,
    ],
    [
      'public.ts',
      "export { other } from './unrelated'; export { chosen as watch } from './nested'",
    ],
    ['nested.ts', "export * from './snapshot'"],
    ['type-only.ts', 'export interface External {}'],
    [
      'unrelated.ts',
      `import { onSnapshot } from 'firebase/firestore'
      export function other() { onSnapshot(ref, render) }`,
    ],
    [
      'snapshot.ts',
      `import { onSnapshot } from 'firebase/firestore'
      export type Result = unknown
      export function chosen() { onSnapshot(ref, render) }`,
    ],
  ])
  const syntax = new Map([...sources].map(([path, source]) => [path, scanModule(path, source)]))
  const imports = moduleIndex([...sources.keys()], syntax)
  const files = new Map(
    [...syntax].map(([path, record]) => [path, { syntax: record, imports: imports.get(path) }]),
  )
  const id = 'snapshot.ts:3:23'
  files.get('snapshot.ts').symbols = [{ id, name: 'chosen', line: 3, column: 23 }]
  const catalog = buildCatalog(stage, { sourceSha256: 'fixture' }, files)
  catalog.symbolLinks = { graphNode: id }
  writeFileSync(join(stage, 'context-catalog.json'), JSON.stringify(catalog))
  writeFileSync(
    join(stage, 'source-index.json'),
    JSON.stringify({ provenance: 'fixture', files: Object.fromEntries(files) }),
  )
  assert.deepEqual(
    traceImports(stage, '/work', 'firebase/firestore/snapshot').hops.map(({ target }) => target),
    ['public.ts', 'nested.ts', 'snapshot.ts'],
  )
  assert.equal(traceImports(stage, '/work', 'snapshot.ts', true).hops.length, 1)
  assert.equal(traceImports(stage, '/work', 'type-only.ts').hops, null)
  assert.equal(traceImports(stage, '/work', 'type-only.ts', true).hops[0].typeOnly, true)
  assert.equal(traceImports(stage, 'snapshot.ts', 'route.ts').hops, null)
  assert.deepEqual(queryCatalog(stage, id).matches[0].graph, ['graphNode'])
  assert.equal(queryCatalog(stage, id, 'snapshot.ts').total, 1)
  assert.equal(queryCatalog(stage, id, 'route.ts').total, 0)

  const packed = 'first\nsecond &amp; third\nlast'
  files.get('snapshot.ts').repomix = { start: 0, end: packed.length, firstLine: 2 }
  writeFileSync(join(stage, 'repomix.xml'), packed)
  writeFileSync(join(stage, 'graph.json'), JSON.stringify({ nodes: [], links: [] }))
  writeFileSync(
    join(stage, 'source-index.json'),
    JSON.stringify({ provenance: 'fixture', files: Object.fromEntries(files) }),
  )
  const excerpt = inspectSource(stage, 'snapshot.ts', 3, 3)
  assert.equal(excerpt.excerptLine, 3)
  assert.equal(excerpt.excerpt, 'second & third')
  assert.equal(excerpt.calls[0].api, 'onSnapshot')
  assert.deepEqual(excerpt.imports, [])
  assert.equal(inspectSource(stage, 'snapshot.ts', 1, 1).excerpt, undefined)
})

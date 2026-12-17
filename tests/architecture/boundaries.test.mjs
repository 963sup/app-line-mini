import test from 'node:test'
import assert from 'node:assert/strict'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { checkContextDiagram, checkContextMaps, checkImportDiagrams } from './context-boundaries.ts'

void test('架構檢查拒絕私有、反向以及跨執行環境的依賴', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'start-boundaries-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))

  function save(path, content) {
    const filename = join(cwd, 'src', path)
    const previous = existsSync(filename) ? readFileSync(filename) : undefined
    mkdirSync(dirname(filename), { recursive: true })
    writeFileSync(filename, content)
    return () => {
      if (previous) writeFileSync(filename, previous)
      else rmSync(filename)
    }
  }

  function check() {
    return spawnSync(
      process.execPath,
      [fileURLToPath(new URL('./architecture.ts', import.meta.url)), 'src/contexts'],
      {
        cwd,
        encoding: 'utf8',
      },
    )
  }

  // The isolated fixture has no application tsconfig, but its aliases must be
  // resolved by the same dependency rules as the production tree.
  writeFileSync(
    join(cwd, 'tsconfig.dependency-cruiser.json'),
    JSON.stringify({
      compilerOptions: {
        module: 'ESNext',
        moduleResolution: 'Bundler',
        paths: { '@/*': ['./src/*'] },
      },
    }),
  )
  save('contexts/profile/domain/notice/notice.ts', 'export type Notice = string')
  save(
    'contexts/profile/contracts/index.ts',
    "export type { Notice } from '../domain/notice/notice.ts'",
  )
  const input = 'contexts/inbox/contracts/operations/notice/read.input.ts'
  save(input, "import type { Notice } from '@/contexts/profile/contracts'")
  save('bootstrap/operations/inbox/read.server.ts', 'export function read() {}')
  save('bootstrap/operations/inbox/index.server.ts', "export { read } from './read.server.ts'")
  save(
    'infrastructure/index.server.ts',
    "export { firestoreTransaction } from './integrations/firebase-admin/firestore/transaction-scope.server.ts'",
  )
  save(
    'routes/functions/inbox/load.functions.ts',
    "import { read } from '@/bootstrap/operations/inbox/index.server.ts'; export const load = () => import('@/bootstrap/operations/inbox/read.server.ts')",
  )
  save('app/query/refresh.ts', "import type { QueryClient } from '@tanstack/react-query'")
  save(
    'app/features/inbox/index.ts',
    "import '@/app/query/refresh'; export const Inbox = () => null",
  )
  save('app/features/inbox/notice.ts', 'export const Notice = () => null')
  save('app/features/profile/index.ts', 'export const Profile = () => null')
  save(
    'app/workflows/inbox/open-notice.ts',
    "import '@/app/features/inbox'; import '@/app/query/refresh'; export const open = () => null",
  )
  save('app/workflows/inbox/index.ts', "export { open } from './open-notice'")
  save(
    'app/widgets/inbox/notice-widget.tsx',
    "import '@/app/features/inbox'; import '@/app/features/profile'; import '@/app/workflows/inbox'; export const NoticeWidget = () => null",
  )
  save('app/widgets/inbox/index.ts', "export { NoticeWidget } from './notice-widget'")
  save('app/pages/inbox/inbox-page.tsx', "import '@/app/widgets/inbox'")
  save('routes/functions/inbox/read.functions.ts', 'export function read() {}')
  save(
    'infrastructure/integrations/firebase/client/firestore/collection.browser.ts',
    'export const firestoreCollection = {}',
  )
  save(
    'infrastructure/index.browser.ts',
    "export { firestoreCollection } from './integrations/firebase/client/firestore/collection.browser.ts'",
  )
  save(
    'app/features/inbox/live.ts',
    "import { firestoreCollection } from '@/infrastructure/index.browser.ts'",
  )
  // The admitted live features may use narrow imports; unrelated features still may not.
  save(
    'app/features/account/achievement/achievements.tsx',
    "import { firestoreCollection } from '@/infrastructure/integrations/firebase/client/firestore/collection.browser.ts'",
  )
  save(
    'infrastructure/integrations/firebase-admin/index.server.ts',
    "export { firestoreTransaction } from './firestore/transaction-scope.server.ts'",
  )
  save('infrastructure/integrations/firebase/client/client.browser.ts', 'export const client = {}')
  save('routes/functions/inbox/read.server.ts', 'export function read() {}')
  save(
    'app/pages/inbox/entry-page.tsx',
    "import { createFileRoute } from '@tanstack/react-router'; export const Route = createFileRoute('/inbox')({})",
  )
  save('app/layouts/mini-app/mini-app-shell.tsx', 'export function MiniAppShell() {}')
  save('app/layouts/mini-app/mini-app-layout.tsx', 'export function MiniAppLayout() {}')
  save(
    'infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts',
    'export function firestoreTransaction(scope) { return scope }',
  )
  save(
    'contexts/context-mapping.json',
    JSON.stringify({ [input.slice('contexts/'.length)]: ['profile'] }),
  )
  symlinkSync(
    fileURLToPath(new URL('../../node_modules', import.meta.url)),
    join(cwd, 'node_modules'),
    'dir',
  )
  save('infrastructure/integrations/line/adapter.browser.ts', 'export const render = () => null')
  save(
    'infrastructure/integrations/line/shared.ts',
    "export { render } from './adapter.browser.ts'",
  )
  save(
    'infrastructure/integrations/line/types.server.ts',
    "import type { render } from './shared.ts'",
  )
  save('infrastructure/integrations/line/index.ts', "import type { Client } from '@line/bot-sdk'")
  save('app/i18n/generated/messages.js', 'export const message = () => "hello"')
  save('app/i18n/generated/messages.d.ts', 'export declare const message: () => string')
  save('app/i18n/generated/server.js', 'export const middleware = () => null')
  save('app/i18n/generated/server.d.ts', 'export declare const middleware: () => null')
  save('app/features/inbox/i18n.ts', "import '@/app/i18n/generated/messages.js'")
  save('server.ts', "import './app/i18n/generated/server.js'")
  save('contexts/inbox/application/ports/in/notice/read.ts', 'export type Read = string')
  save(
    'contexts/inbox/application/queries/notice/read.ts',
    "import type { Read } from '../../ports/in/notice/read'; export function read(id: Read) { return id }",
  )
  save(
    'contexts/inbox/contracts/application.ts',
    "export { read } from '../application/queries/notice/read'",
  )
  save(
    'contexts/inbox/contracts/persistence.ts',
    "export type { Read } from '../application/ports/in/notice/read'",
  )
  save(
    'bootstrap/operations/inbox/bind.server.ts',
    "import { read } from '@/contexts/inbox/contracts/application'",
  )
  // Domain-specific contracts remain local even when their name once had an exception.
  save('contexts/inbox/contracts/activity.ts', 'export type Activity = string')
  save('contexts/inbox/contracts/contract-document.ts', 'export type Document = string')
  save(
    'contexts/inbox/domain/notice/notice.ts',
    [
      'export function eligible(actor: string) { return actor.length > 0 }',
      'export class Recipient {}',
    ].join('\n'),
  )
  save(
    'contexts/inbox/contracts/index.ts',
    [
      "export type { Activity } from './activity'",
      "export { eligible as allowed, Recipient } from '../domain/notice/notice'",
    ].join('\n'),
  )
  save(
    'bootstrap/operations/inbox/policy.server.ts',
    "export { allowed as policy } from '@/contexts/inbox/contracts'",
  )
  // Same spelling, different declaration. Composition may inject a callback without executing it.
  save(
    'bootstrap/dependencies/inbox/policy.server.ts',
    [
      "import { allowed } from '@/contexts/inbox/contracts'",
      "import { read } from '@/contexts/inbox/contracts/application'",
      'const callbacks: Array<typeof allowed> = []; callbacks.push(allowed)',
      'const registry = new Map<string, typeof allowed>(); registry.set("rule", allowed)',
      'const eligible = (value: string) => value.trim()',
      "Array.from(['a'], eligible); Promise.resolve(allowed)",
      "export const bind = { allowed, user: read(eligible('input')) }",
    ].join('\n'),
  )
  save(
    'adapters/out/messaging/format.ts',
    'export const format = (allowed: (id: string) => boolean, id: string) => allowed(id)',
  )
  save(
    'bootstrap/operations/inbox/observe.server.ts',
    "import type { Activity } from '@/contexts/inbox/contracts'",
  )
  save('adapters/in/line/decode.ts', 'export const decode = () => "intent"')
  save('adapters/out/messaging/send.ts', 'export const send = () => true')
  save('routes/api/handlers/inbox/decode.server.ts', "import '@/adapters/in/line/decode'")
  save('bootstrap/operations/inbox/send.server.ts', "import '@/adapters/out/messaging/send'")
  // An adapter may use native handles internally. Its exposed callback must stay opaque.
  save(
    'infrastructure/persistence/inbox/store.server.ts',
    [
      "import type { Transaction } from 'firebase-admin/firestore'",
      "export { firestoreTransaction as unwrap } from '@/infrastructure/index.server.ts'",
      'export function compose(use: (scope: { brand: true }) => void) { use({ brand: true }) }',
      'export function nested() { return { dependencies: { cursor: undefined as Transaction | undefined } } }',
      'export function opaque() { return { dependencies: { cursor: { brand: true } } } }',
      'export function bundle() { return { cursor: undefined as unknown as Transaction } }',
      'export function expose(use: (raw: Transaction) => void, tx: Transaction) { use(tx) }',
    ].join('\n'),
  )
  save(
    'bootstrap/operations/inbox/safe.server.ts',
    [
      "import { compose, opaque } from '@/infrastructure/persistence/inbox/store.server.ts'",
      'const firestoreTransaction = (scope: { brand: true }) => scope.brand',
      'const safe = opaque()',
      'compose(scope => firestoreTransaction(scope))',
    ].join('\n'),
  )
  const valid = check()
  assert.equal(valid.status, 0, valid.stderr)

  for (const targets of ['profile', [], ['profile', 'profile']]) {
    const restoreMapping = save(
      'contexts/context-mapping.json',
      JSON.stringify({ [input.slice('contexts/'.length)]: targets }),
    )
    assert.match(check().stderr, /跨域契約目標/)
    restoreMapping()
  }
  const restoreImport = save(input, 'export type Notice = string')
  assert.match(check().stderr, /未使用的跨域契約登記/)
  restoreImport()

  const restoreServer = save(
    'app/features/inbox/i18n.ts',
    "import '@/app/i18n/generated/server.js'",
  )
  assert.match(check().stderr, /i18n Server middleware 僅限框架入口/)
  restoreServer()
  const restoreDomain = save(
    'contexts/profile/domain/notice/localized.ts',
    "import '@/app/i18n/generated/messages.js'",
  )
  assert.match(check().stderr, /i18n 僅屬於呈現層/)
  restoreDomain()

  const restoreOpenAI = save(
    'infrastructure/integrations/openai/recognition.server.ts',
    'export const read = () => 1',
  )
  for (const [path, source, reason] of [
    ...[
      "import { firestoreTransaction as local } from '@/infrastructure/index.server.ts'; const forwarded = local",
      "import * as api from '@/infrastructure/index.server.ts'; const key = 'firestoreTransaction'; const forwarded = api[key]",
      "export { unwrap as read } from '@/infrastructure/persistence/inbox/store.server.ts'",
      "export * from '@/infrastructure/persistence/inbox/store.server.ts'",
      "const unsafe = require('@/infrastructure/persistence/inbox/store.server.ts').unwrap",
      "const { unwrap: load } = await import('@/infrastructure/persistence/inbox/store.server.ts')",
      "import type { Transaction as Raw } from 'firebase-admin/firestore'",
      "import { expose } from '@/infrastructure/persistence/inbox/store.server.ts'; expose(tx => void tx, undefined!)",
      "import { nested } from '@/infrastructure/persistence/inbox/store.server.ts'; const forwarded = nested()",
      "import { bundle } from '@/infrastructure/persistence/inbox/store.server.ts'; const forwarded = bundle()",
    ].map((entry) => [
      'bootstrap/dependencies/inbox/indirect.server.ts',
      entry,
      /indirect\.server\.ts:1 .*opaque TransactionScope/,
    ]),
    ...[
      "import { policy as alias } from '@/bootstrap/operations/inbox/policy.server'; const fn = alias; fn('user')",
      "import * as rules from '@/contexts/inbox/contracts'; rules['allowed']('user')",
      "const { allowed: fn } = await import('@/contexts/inbox/contracts'); fn('user')",
      "import { allowed } from '@/contexts/inbox/contracts'; allowed.call(undefined, 'user')",
      "import { allowed } from '@/contexts/inbox/contracts'; ['user'].filter(allowed)",
      "import { policy } from '@/bootstrap/operations/inbox/policy.server'; Array.from(['user'], policy)",
      "import { allowed } from '@/contexts/inbox/contracts'; Promise.resolve('user').then(allowed)",
      "import { allowed } from '@/contexts/inbox/contracts'; new Set(['user']).forEach(allowed)",
      "import { allowed } from '@/contexts/inbox/contracts'; const values: ReadonlyArray<string> = ['user']; values.map(allowed)",
      "import { allowed } from '@/contexts/inbox/contracts'; Reflect.apply(allowed, undefined, ['user'])",
      "const { allowed: fn } = require('@/contexts/inbox/contracts'); fn('user')",
    ].map((entry) => [
      'bootstrap/dependencies/inbox/gate.server.ts',
      entry,
      /gate\.server\.ts:1 .*Domain.*contexts\/inbox\/domain\/notice\/notice\.ts/,
    ]),
    [
      'adapters/out/messaging/audience.ts',
      "import { allowed } from '@/contexts/inbox/contracts'; export const send = (id:string) => allowed(id)",
      /audience\.ts:1 .*Domain.*contexts\/inbox\/domain\/notice\/notice\.ts/,
    ],
    [
      'adapters/in/line/identity.ts',
      "import { Recipient } from '@/contexts/inbox/contracts'; new Recipient()",
      /identity\.ts:1 .*Domain.*contexts\/inbox\/domain\/notice\/notice\.ts/,
    ],
    ['adapters/bridge.ts', 'export const bridge = 1', /Adapter 須明確區分/],
    ['adapters/in/line/bridge.ts', "import '@/adapters/out/messaging/send'", /adapter-in-no-out/],
    [
      'adapters/out/messaging/bridge.ts',
      "export * from '@/adapters/in/line/decode'",
      /adapter-out-no-in/,
    ],
    [
      'adapters/in/line/store.ts',
      "import '@/infrastructure/index.server'",
      /layer-direction-adapters/,
    ],
    [
      'contexts/profile/domain/notice/bad.ts',
      "import '@/adapters/in/line/decode'",
      /layer-direction-contexts/,
    ],
    ['adapters/out/messaging/sdk.ts', "import 'firebase/firestore'", /SDK 須經既有平台入口/],
    [
      'routes/functions/inbox/recognize.functions.ts',
      "import { read } from '@/infrastructure/integrations/openai/recognition.server'",
      /transport-no-openai-adapter/,
    ],
    [
      'bootstrap/operations/inbox/observe.server.ts',
      "import type { Activity } from '@/contexts/inbox/contracts/activity'",
      /external-context-public-entry/,
    ],
    [
      'infrastructure/persistence/inbox/documents.ts',
      "import type { Document } from '@/contexts/inbox/contracts/contract-document'",
      /external-context-public-entry/,
    ],
    [
      'contexts/inbox/application/queries/notice/read.ts',
      "import type { Activity } from '../../../contracts/activity'",
      /context-application-inner-only/,
    ],
    [
      'contexts/inbox/contracts/persistence.ts',
      "export { read } from '../application/queries/notice/read'",
      /context-contract-no-use-case/,
    ],
    [
      'contexts/inbox/contracts/client.ts',
      "export { read } from './application'",
      /context-contract-no-use-case/,
    ],
    [
      'contexts/inbox/contracts/operations/notice/types.ts',
      "export type { read } from '@/contexts/inbox/application/queries/notice/read'",
      /context-contract-no-use-case/,
    ],
    [
      'contexts/inbox/application/ports/out/notice/store.ts',
      "import type { read } from '@/contexts/inbox/application/queries/notice/read'",
      /context-port-no-use-case/,
    ],
    [
      'routes/functions/inbox/use.functions.ts',
      "import { read } from '@/contexts/inbox/contracts/application'",
      /transport-context-contract-only/,
    ],
    [
      'routes/api/inbox/route.ts',
      "import type { Read } from '@/contexts/inbox/contracts/persistence'",
      /transport-context-contract-only/,
    ],
    [
      'core/event/clock.ts',
      "export const now = () => Date['now']()",
      /Core 不可呼叫非確定性或 I\/O API/,
    ],
    [
      'core/query/network.ts',
      "export const read = () => globalThis.fetch('/api')",
      /Core 不可呼叫非確定性或 I\/O API/,
    ],
    [
      'core/query/external.ts',
      "import type { ZodType } from 'zod'; export type Query = ZodType",
      /Core 外部依賴須符合白名單/,
    ],
    ['core/query/external.ts', "export { object } from 'valibot'", /Core 外部依賴須符合白名單/],
    [
      'core/operation/contract.ts',
      "import type { GenericSchema } from 'valibot'; export type Schema = GenericSchema",
      /Core 外部依賴須符合白名單/,
    ],
    [
      'core/query/external.ts',
      "export const load = () => import('valibot')",
      /Core 外部依賴須符合白名單/,
    ],
    [
      'app/features/inbox/platform.ts',
      "import '@/infrastructure/integrations/line/index'",
      /瀏覽器可達的 Bot SDK 引用未登記/,
    ],
    [
      'app/features/inbox/contract.ts',
      "export type { Notice } from '@/contexts/profile/contracts'",
      /app-transport-no-domain-barrel/,
    ],
    [
      'contexts/inbox/contracts/operations/notice/other.input.ts',
      "export type { Notice } from '@/contexts/profile/contracts'",
      /未登記跨域契約/,
    ],
    [
      'app/features/inbox/sdk.ts',
      "import type { Client } from '@line/bot-sdk'",
      /LINE SDK 屬於 LINE Integration/,
    ],
    [
      input,
      "import type { Notice } from '@/contexts/profile/domain/notice/notice.ts'",
      /context-cross-owner-public-entry/,
    ],
    [
      'bootstrap/operations/inbox/wire.server.ts',
      "import {firestoreTransaction as unwrap} from '@/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'; export function clean(scope) { const {db, transaction} = unwrap(scope); transaction.delete(db.collection('notifications').doc('n')) }",
      /集合與文件讀寫應經來源持久化 Adapter/,
    ],
    [
      'bootstrap/operations/inbox/wire.server.ts',
      "import {firestoreTransaction} from '@/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'",
      /bootstrap-firestore-public-entry/,
    ],
    [
      'bootstrap/operations/inbox/wire.server.ts',
      "import {firestoreTransaction} from '@/infrastructure/integrations/firebase-admin/index.server.ts'",
      /bootstrap-firestore-public-entry/,
    ],
    [
      'bootstrap/dependencies/inbox/firestore/store.server.ts',
      "import type { Firestore } from 'firebase-admin/firestore'; export function store(db: Firestore) { return db.collection('notifications') }",
      /集合與文件讀寫應經來源持久化 Adapter/,
    ],
    [
      'app/features/inbox/live.ts',
      "import { firestoreCollection } from '@/infrastructure/integrations/firebase/client/firestore/collection.browser.ts'",
      /app-live-collection-entry/,
    ],
    [
      'app/features/repository/issue-template/template-source.tsx',
      "import { firestoreCollection } from '@/infrastructure/integrations/firebase/client/firestore/collection.browser.ts'",
      /app-live-collection-entry/,
    ],
    [
      'app/features/repository/repository/repository-directory.tsx',
      "import { firestoreCollection } from '@/infrastructure/integrations/firebase/client/firestore/collection.browser.ts'",
      /app-live-collection-entry/,
    ],
    [
      'bootstrap/operations/profile/index.server.ts',
      "export {read} from '../inbox/read.server.ts'",
      /operation-entry-own-scope/,
    ],
    [
      'bootstrap/operations/inbox/index.server.ts',
      "export * from './read.server.ts'",
      /具名再匯出/,
    ],
    [
      'routes/functions/inbox/load.functions.ts',
      "import {read} from '@/bootstrap/operations/inbox/read.server.ts'",
      /transport-static-operation-entry/,
    ],
    [
      'bootstrap/operations/inbox/wire.server.ts',
      "import {firestoreTransaction as unwrap} from '@/infrastructure/index.server.ts'; export function clean(scope) { const {db, transaction} = unwrap(scope); transaction.delete(db.collection('notifications').doc('n')) }",
      /集合與文件讀寫應經來源持久化 Adapter/,
    ],
    [input, "export * from '@/bootstrap/operations/inbox/read.server.ts'", /layer-direction-/],
    [
      'app/features/inbox/page.ts',
      "import type { read } from '@/bootstrap/operations/inbox/read.server.ts'",
      /layer-direction-app/,
    ],
    [
      'app/features/inbox/page.ts',
      "import '@/bootstrap/operations/inbox/read.server.ts'",
      /瀏覽器不得匯入 Server/,
    ],
    [
      'bootstrap/operations/inbox/wire.server.ts',
      "import '@/infrastructure/integrations/firebase/client/client.browser.ts'",
      /Server 不得匯入瀏覽器/,
    ],
    [
      'infrastructure/integrations/line/sender.server.ts',
      "export const send = () => import('./shared.ts')",
      /Server 不得間接載入瀏覽器實作 .*sender\.server\.ts → .*shared\.ts → .*adapter\.browser\.ts/,
    ],
    [
      'infrastructure/integrations/firebase/client/client.browser.ts',
      "import type { firestoreTransaction } from '@/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'",
      /Firebase Web／Emulator 不得依賴 Admin Integration|瀏覽器不得匯入 Server/,
    ],
    [
      'infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts',
      "import '@/infrastructure/integrations/firebase/client/client.browser.ts'",
      /Firebase Admin 僅共用 Emulator 位址契約|Server 不得匯入瀏覽器/,
    ],
    [
      'app/features/inbox/telegram.ts',
      "import { Bot } from 'grammy'",
      /grammY SDK 屬於 Telegram Server Integration|瀏覽器/,
    ],
    [
      'contexts/inbox/domain/notice/telegram.ts',
      "import type { Bot } from 'grammy'",
      /grammY SDK 屬於 Telegram Server Integration/,
    ],
    [
      'infrastructure/persistence/inbox/store.ts',
      "import '@/bootstrap/operations/inbox/read.server.ts'",
      /layer-direction-/,
    ],
    ['core/operation/value.ts', "import '@/contexts/profile/contracts'", /layer-direction-/],
    [
      'app/pages/inbox/entry-page.tsx',
      "import type { read } from '@/routes/functions/inbox/read.server.ts'",
      /page-composition-only|app-rpc-only/,
    ],
    [
      'app/pages/inbox/entry-page.tsx',
      "import '@/app/layouts/mini-app/mini-app-shell.tsx'",
      /layout-public-entry/,
    ],
    [
      'app/pages/inbox/inbox-page.tsx',
      "import '@/routes/functions/inbox/read.functions.ts'",
      /page-composition-only/,
    ],
    [
      'app/pages/_mini-app/$id/page.tsx',
      'export function InboxPage() {}',
      /頁面路徑須以業務語意命名/,
    ],
    [
      'app/features/inbox/navigation.tsx',
      "import { useSearch } from '@tanstack/react-router'",
      /App 必須透過 Props 或插槽取得路由資料與導航/,
    ],
    [
      'app/pages/inbox/inbox-page.tsx',
      "import { useQuery as readInbox } from '@tanstack/react-query'",
      /須透過 Feature 或 Workflow 管理資料互動/,
    ],
    [
      'app/layouts/mini-app/mini-app-shell.tsx',
      "import * as Query from '@tanstack/react-query'",
      /須透過 Feature 或 Workflow 管理資料互動/,
    ],
    [
      'app/pages/inbox/entry-page.tsx',
      "import('@tanstack/react-form')",
      /須透過 Feature 或 Workflow 管理資料互動/,
    ],
    [
      'shadcn/components/icon.tsx',
      "import type { Firestore } from 'firebase/firestore'",
      /基礎 UI 不可依賴資料、路由或平台 SDK/,
    ],
    ['app/query/policy.ts', "import '@/app/features/profile'", /query-no-app-dependencies/],
    ['app/widgets/inbox/refresh.ts', "import '@/app/query/refresh'", /query-consumers/],
    [
      'app/features/inbox/cross-domain.ts',
      "import type { Profile } from '@/app/features/profile'",
      /feature-no-cross-owner/,
    ],
    [
      'app/features/inbox/composition.ts',
      "import '@/app/widgets/inbox'",
      /feature-no-composition-layer/,
    ],
    [
      'app/widgets/inbox/query.ts',
      "import { useQuery as readInbox } from '@tanstack/react-query'",
      /須透過 Feature 或 Workflow 管理資料互動/,
    ],
    [
      'app/widgets/inbox/write.ts',
      "import { useMutation as changeInbox } from '@tanstack/react-query'",
      /須透過 Feature 或 Workflow 管理資料互動/,
    ],
    [
      'app/widgets/inbox/preferences.ts',
      "export function read() { return localStorage.getItem('inbox') }",
      /瀏覽器儲存應由具名 Feature 管理/,
    ],
    [
      'app/widgets/inbox/rpc.ts',
      "import '@/routes/functions/inbox/read.functions.ts'",
      /(?:widget|workflow)-composition-only/,
    ],
    [
      'app/workflows/inbox/layout.ts',
      "import '@/app/layouts/mini-app/mini-app-layout.tsx'",
      /(?:widget|workflow)-composition-only/,
    ],
    [
      'app/workflows/inbox/private-feature.ts',
      "export * from '@/app/features/inbox/notice'",
      /workflow-feature-public-entry/,
    ],
    [
      'app/features/inbox/query-keys.ts',
      "import { Inbox } from './index'",
      /查詢鍵公開契約不可依賴執行期模組/,
    ],
    [
      'app/widgets/invalid-index/index.ts',
      "export * from './notice-widget'",
      /組合入口須以具名再匯出/,
    ],
    [
      'app/workflows/foreign-index/index.ts',
      "export { Profile } from '@/app/features/profile'",
      /composition-index-own-capability/,
    ],
    [
      'app/pages/inbox/private-page.tsx',
      "import('@/app/widgets/inbox/notice-widget')",
      /composition-public-entry/,
    ],
    [
      'app/features/inbox/navigation.tsx',
      "export const route = '/_mini-app/inbox'",
      /App 不可引用 Route ID/,
    ],
    ['routes/api/inbox/route.ts', "import '@/app/features/inbox'", /transport-no-presentation/],
    ['contexts/inbox/application/commands/run.ts', 'export function run() {}', /須置於具名能力/],
    [
      'contexts/profile/domain/notice/another.ts',
      'export type Notice = number',
      /在 Domain 重複定義/,
    ],
    [
      'routes/api/handlers/inbox/read.http.server.ts',
      '/** @publicHttpRoute /api/read */\nexport function GET() {}',
      /HTTP 路由 \/api\/read 未接入/,
    ],
  ]) {
    const reset = save(path, source)
    assert.match(check().stderr, reason)
    reset()
  }
  restoreOpenAI()

  const removeMissing = save('core/operation/unresolved.ts', "import './missing'")
  assert.match(check().stderr, /無法解析/)
  removeMissing()
  const removeTest = save('core/operation/fixture.test.ts', 'export const fixture = 1')
  const removeTestImport = save('core/operation/fixture-consumer.ts', "import './fixture.test.ts'")
  assert.match(check().stderr, /生產程式不可匯入測試|無法解析/)
  removeTestImport()
  removeTest()

  const removeA = save('core/operation/a.ts', "import './b.ts'")
  const removeB = save('core/operation/b.ts', "import './a.ts'")
  assert.match(check().stderr, /no-circular/)
  removeB()
  removeA()
  const removeTypeA = save('core/operation/a.ts', "export type { B } from './b.ts'")
  const removeTypeB = save('core/operation/b.ts', "export type B = import('./a.ts').A")
  assert.match(check().stderr, /no-circular/)
  removeTypeB()
  removeTypeA()
  const removeDynamicA = save('core/operation/a.ts', "export const load = () => import('./b.ts')")
  const removeDynamicB = save('core/operation/b.ts', "import './a.ts'")
  assert.match(check().stderr, /no-circular/)
  removeDynamicB()
  removeDynamicA()
  const restored = check()
  assert.equal(restored.status, 0, restored.stderr)
})

void test('領域索引須連到來源文件，模組地圖與該域目錄雙向一致', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'context-map-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const write = (path, text) => writeFileSync(join(root, path), text)
  const check = () => checkContextMaps(root, ['profile'])
  mkdirSync(join(root, 'profile/domain/notice'), { recursive: true })
  const docs = ['CONTEXT.md', 'language.md', 'model.md', 'ports.md', 'firestore-collections.json']
  for (const file of docs) write('profile/' + file, file)
  const index = [
    '## 領域文件閱讀索引',
    '| Context | 文件 |',
    '| --- | --- |',
    '| Profile | ' + docs.map((file) => '[文件](profile/' + file + ')').join(' ') + ' |',
  ].join('\n')
  const map = (path) =>
    write(
      'domain-map.md',
      [
        '## Bounded Contexts（界限上下文）',
        '| Context | 來源 |',
        '| --- | --- |',
        '| Profile | [章程](profile/CONTEXT.md) · [詞彙](profile/language.md) |',
        '#### Domain Module Map',
        '| Context | 模組 |',
        '| --- | --- |',
        '| [Profile](profile/model.md) | [notice](' + path + ') |',
      ].join('\n'),
    )
  write('README.md', index)
  map('profile/domain/notice/')
  check()
  map('inbox/domain/notice/')
  assert.throws(check, /模組名稱與路徑不符/)
  map('profile/domain/notice/')
  const validMap = readFileSync(join(root, 'domain-map.md'), 'utf8')
  write('domain-map.md', validMap.replace('[Profile]', '[Inbox]'))
  assert.throws(check, /模組名稱與路徑不符/)
  write('domain-map.md', validMap.replace('[notice]', '[other]'))
  assert.throws(check, /模組名稱與路徑不符/)
  write('domain-map.md', validMap.replace('profile/language.md', 'inbox/language.md'))
  assert.throws(check, /Bounded Contexts 缺少 profile\/language.md/)
  write('domain-map.md', validMap)
  write('README.md', index.replace('Profile', 'Inbox'))
  assert.throws(check, /與 Context 目錄不符/)
  write('README.md', index)
  mkdirSync(join(root, 'profile/domain/preferences'))
  assert.throws(check, /profile 的 Domain Module Map/)
  write('README.md', index.replace('profile/ports.md', 'inbox/ports.md'))
  assert.throws(check, /領域文件閱讀索引缺少 profile\/ports.md/)
  write('README.md', index)
  rmSync(join(root, 'profile/model.md'))
  assert.throws(check, /缺少來源檔案 profile\/model.md/)
})

void test('跨域圖須保留直接匯入方向、孤立節點及正確的消費端', () => {
  const edges = new Map([
    ['inbox', new Set(['profile'])],
    ['profile', new Set()],
    ['archive', new Set()],
  ])
  const check = (rows) =>
    checkContextDiagram(
      ['### Context 內部構件與跨域協作', '```mermaid', 'flowchart TD', ...rows, '```'].join('\n'),
      edges,
    )
  check(['Inbox -->|型別| Profile', 'Archive'])
  for (const rows of [
    ['Profile --> Inbox', 'Archive'],
    ['Inbox --> Profile'],
    ['Inbox --> Profile', 'Archive --> Profile'],
    ['Inbox --> Profile', 'Archive', 'Legacy'],
    ['Inbox --> Profile', 'Archive', 'Inbox --> Profile'],
  ])
    assert.throws(() => check(rows), /跨域圖/)
})

void test('總圖與轉正圖要求實際直接匯入，拒絕反向、傳遞、重複與失效節點', () => {
  const use = 'contexts/project/contracts/application.ts'
  const query = 'contexts/project/application/commands/project-item/convert-draft-issue.ts'
  const port = 'contexts/project/application/ports/out/project-item/convert-draft-issue.ts'
  const modules = new Map([
    [use, new Set([query])],
    [query, new Set([port])],
    [port, new Set()],
  ])
  const overview = 'Use["公開用例"] --> Cases\nCases -->|意圖| Ports'
  const example = 'Use --> App\nApp --> Port'
  function check(main, detail = example) {
    const doc = [
      '### 整體依賴圖',
      '```mermaid',
      'flowchart TD',
      main,
      '```',
      '#### Context 內部依賴',
      '```mermaid',
      'flowchart TD',
      detail,
      '```',
    ].join('\r\n')
    return checkImportDiagrams(doc, modules, (path) => path)
  }
  assert.deepEqual(check(overview), [
    { source: 'Cases', target: 'Ports', illustrated: true },
    { source: 'Use', target: 'Cases', illustrated: true },
  ])
  const core = 'core/time/calendar-day.ts'
  modules.set(core, new Set())
  modules.get(port).add(core)
  assert.throws(() => check(overview + '\nCore'), /整體依賴圖漏列直接匯入 Ports → Core/)
  const supplement = ['```', '**補充視圖**', '```mermaid', 'flowchart TD', 'Ports --> Core'].join(
    '\n',
  )
  assert.ok(
    check(overview + '\n' + supplement).some(
      (edge) => edge.source === 'Ports' && edge.target === 'Core' && edge.illustrated,
    ),
  )
  assert.throws(() => check(overview + '\nPorts --> Core\n' + supplement), /重複匯入邊/)
  assert.throws(
    () => check(overview + '["操作需求"]\n' + supplement.replace('Ports -->', 'Ports["用例"] -->')),
    /節點名稱不一致 Ports/,
  )
  assert.throws(
    () => check(overview + '\n' + supplement.replace('flowchart TD', 'flowchart LR')),
    /需要非空/,
  )
  modules.get(port).delete(core)
  modules.delete(core)
  assert.throws(
    () => check(overview, 'Use --> App\nPort'),
    /Context 內部依賴漏列直接匯入 App → Port/,
  )
  modules.set('unowned/new.ts', new Set())
  assert.throws(() => check(overview), /整體依賴圖須唯一歸類 unowned/)
  modules.delete('unowned/new.ts')
  assert.throws(() => check('Cases --> Use\nCases --> Ports'), /整體依賴圖缺少直接匯入 Cases → Use/)
  assert.throws(() => check(overview + '\nUse --> Ports'), /缺少直接匯入 Use → Ports/)
  assert.throws(() => check(overview + '\nUse --> Cases'), /重複匯入邊/)
  assert.throws(() => check('Use --> Cases'), /缺少節點 Ports/)
  assert.throws(
    () => check(overview, example + '\nUse --> Port'),
    /Context 內部依賴缺少直接匯入 Use → Port/,
  )
  assert.throws(() => check(overview, example + '\nLegacy'), /缺少來源模組 Legacy/)
})

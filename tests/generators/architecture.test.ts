import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { verifyArchitecture } from '../../scripts/verify/architecture.ts'

function check(path: string, specifier: string) {
  return verifyArchitecture(undefined, new Map([[path, 'import ' + JSON.stringify(specifier)]]))
}

test('組裝層只使用 Context 公開介面', () => {
  assert.throws(
    () =>
      check(
        'src/composition/probe.server.ts',
        '../contexts/repository/adapters/out/repository-store.server.ts',
      ),
    /repository-store/,
  )
  assert.throws(
    () =>
      check('src/composition/probe.ts', '../contexts/repository/composition/persistence.server.ts'),
    /persistence\.server/,
  )
  assert.doesNotThrow(() =>
    check(
      'src/composition/probe.server.ts',
      '../contexts/repository/composition/persistence.server.ts',
    ),
  )
})

test('技術整合不依賴 Context，Rich Menu UI 不直接依賴發布端', () => {
  assert.throws(
    () =>
      check(
        'src/integrations/firebase/probe.server.ts',
        '../../contexts/account/contracts/index.ts',
      ),
    /account\/contracts/,
  )
  assert.throws(
    () =>
      check('src/integrations/line/messaging/rich-menu/ui/probe.tsx', '../publish-grid.server.ts'),
    /publish-grid/,
  )
  assert.throws(() => check('src/lib/probe.ts', 'node:fs'), /缺少架構所有者/)
})

test('路由與根層組裝透過具名 Integration 使用平台 SDK', () => {
  assert.throws(() => check('src/composition/probe.server.ts', '@line/bot-sdk'), /具名 Integration/)
  assert.throws(() => check('src/routes/api/probe.ts', 'firebase-admin/firestore'), /具名 Integration/)
  assert.throws(() => check('src/hooks/use-probe.ts', 'react'), /缺少架構所有者/)
})

test('生成預案沿既有公開匯出、型別及動態引用查證循環與依賴方向', (t) => {
  const project = mkdtempSync(join(tmpdir(), 'scaffold-overlay-'))
  t.after(() => rmSync(project, { recursive: true, force: true }))
  const root = join(project, 'src/contexts')
  const domain = join(root, 'ledger/domain')
  const policy = join(domain, 'policy.ts')
  const limits = join(domain, 'limits/index.ts')
  mkdirSync(dirname(limits), { recursive: true })
  const amount = join(domain, 'amount.ts')
  writeFileSync(amount, 'export type Amount = number')
  writeFileSync(limits, "export type { Amount } from '../amount.js'")
  writeFileSync(policy, "export type { Amount } from './limits'")

  const plan = (body: string) => new Map([[amount, body]])
  assert.doesNotThrow(() => verifyArchitecture(root, plan('export type Amount = number')))
  assert.throws(
    () =>
      verifyArchitecture(
        root,
        plan("export const policy = () => import('@/contexts/ledger/domain/policy')"),
      ),
    /循環依賴 .*amount\.ts → .*policy\.ts → .*limits[/\\]index\.ts → .*amount\.ts/,
  )
  writeFileSync(policy, "export * from '../adapters/out/database.ts'")
  assert.throws(
    () => verifyArchitecture(root, plan("export type Amount = import('./policy').Amount")),
    /policy\.ts.*adapters\/out\/database/,
  )
  assert.doesNotThrow(() =>
    verifyArchitecture(
      root,
      new Map([
        [amount, "export type { Amount } from './policy'"],
        [policy, 'export type Amount = number'],
      ]),
    ),
  )
})

test('取消登記前會檢查保留的手寫檔是否仍依賴它', (t) => {
  const project = mkdtempSync(join(tmpdir(), 'scaffold-removal-'))
  t.after(() => rmSync(project, { recursive: true, force: true }))
  const root = join(project, 'src/contexts')
  const ui = join(root, 'reviews/ui')
  mkdirSync(ui, { recursive: true })
  const retained = join(ui, 'overview.ts')
  const removed = join(ui, 'query-options.ts')
  writeFileSync(retained, "export { options } from './query-options'")
  writeFileSync(removed, 'export const options = {}')
  assert.throws(() => verifyArchitecture(root, new Map(), [removed]), /overview\.ts.*預定移除/)
  assert.doesNotThrow(() => verifyArchitecture(root, new Map([[retained, 'export {}']]), [removed]))
})

test('跨域伺服器模組須由擁有者明確公開，手寫 HTTP 只公開給登記路由', () => {
  const source = 'src/contexts/orders/composition/persistence.server.ts'
  const consumer = 'src/contexts/reporting/adapters/out/sales.server.ts'
  const ref = "import '../../../orders/composition/persistence.server'"
  const plan = (entry: string) =>
    new Map([
      [source, entry],
      [consumer, ref],
    ])
  assert.throws(
    () => verifyArchitecture(undefined, plan('export const load = () => 1')),
    /persistence\.server/,
  )
  assert.doesNotThrow(() =>
    verifyArchitecture(
      undefined,
      plan('/** @publicServerContract */\nexport const load = () => 1'),
    ),
  )
  assert.throws(
    () =>
      check(
        'src/routes/api/private.ts',
        '../../contexts/repository/composition/manage-repository.server',
      ),
    /manage-repository/,
  )
  assert.throws(
    () => check('src/routes/private.tsx', '../contexts/repository/adapters/in/manage-issue.input'),
    /manage-issue/,
  )
  assert.throws(
    () => check('src/routes/private.tsx', '../contexts/account/composition/persistence.server.ts'),
    /persistence\.server/,
  )
})

test('根層、私有測試模組及路由登記也受預檢', () => {
  assert.throws(
    () => check('src/shared/operations.ts', '../contexts/account/domain/ownership'),
    /缺少架構所有者/,
  )
  assert.throws(
    () => check('src/router.tsx', './contexts/account/domain/ownership'),
    /domain\/ownership/,
  )
  assert.throws(
    () => check('src/contexts/repository/ui/example.ts', '../tests/fixtures/repository-resources'),
    /tests\/fixtures/,
  )
  assert.throws(
    () =>
      verifyArchitecture(
        undefined,
        new Map([
          [
            'src/routes/fake.tsx',
            "// feature:new registration account.read-account\nimport '../contexts/account/adapters/in/read-account.functions'",
          ],
        ]),
      ),
    /read-account.functions/,
  )
  assert.throws(
    () =>
      verifyArchitecture(
        undefined,
        new Map([
          ['src/routes/fake.tsx', "const all = import.meta.glob('../contexts/*/domain/*.ts')"],
        ]),
      ),
    /glob|domain/,
  )
})

test('公開契約允許型別契約並拒絕空白登記', () => {
  const file = 'src/contexts/project/contracts/index.ts'
  assert.throws(() => verifyArchitecture(undefined, new Map([[file, 'export {}']])), /公開契約入口/)
  assert.doesNotThrow(() =>
    verifyArchitecture(undefined, new Map([[file, 'export type Scope = string']])),
  )
})

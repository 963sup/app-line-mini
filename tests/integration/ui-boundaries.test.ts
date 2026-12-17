import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'

void test('UI 邊界檢查拒絕跨領域私有匯入和組裝層直接寫入', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'ui-boundary-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function write(path: string, code: string) {
    const file = join(root, 'src', path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, code)
  }
  const verify = () =>
    spawnSync(
      process.execPath,
      [resolve('tests/architecture/architecture.ts'), join(root, 'src/contexts')],
      { encoding: 'utf8' },
    )
  const route = 'app/pages/account/account-page.tsx'
  const account = 'app/features/account/index.ts'
  write('contexts/iam/contracts/index.ts', 'export type Account = string')
  // The feature still publishes account.* after its source moves to IAM.
  write('app/features/account/query-keys.ts', "export const key = { queryKey: ['account.list'] }")
  write(account, 'export const account = "account"')
  write('app/features/project/index.ts', 'export const project = "project"')
  write(route, "import { account } from '../../features/account'\nexport { account }")
  const valid = verify()
  assert.equal(valid.status, 0, valid.stderr)

  for (const [path, source, diagnostic] of [
    [
      'app/pages/project/list-page.tsx',
      "export const key = { queryKey: ['account.list'] }",
      /須使用 account 公開的 Query Key/,
    ],
    [route, "import '../../features/account/private'", /feature-public-entry/],
    [account, "import '../project/private'", /feature-no-cross-owner/],
    [
      'app/layouts/mini-app/mini-app-layout.tsx',
      "import '../../pages/settings/settings-page'",
      /layout-composition-only/,
    ],
    [
      'shadcn/components/button.tsx',
      "import '../../app/layouts/mini-app/mini-app-layout'",
      /layer-direction-shadcn/,
    ],
    [
      'app/features/account/route.tsx',
      "import '../../pages/settings/settings-page'",
      /feature-no-composition-layer/,
    ],
    [route, 'export const submit = () => fetch("/api/project/manage")', /應由具名 Feature 管理/],
  ] as const) {
    write('app/features/account/private.ts', 'export {}')
    write('app/features/project/private.ts', 'export {}')
    write('app/layouts/mini-app/mini-app-layout.tsx', 'export {}')
    write('app/pages/settings/settings-page.tsx', 'export {}')
    write(path, source)
    const result = verify()
    assert.equal(result.status, 1, path)
    assert.match(result.stderr, diagnostic)
    write(path, 'export {}')
  }
  assert.equal(verify().status, 0)
  write('app/pages/account/repositories.$ownerId.tsx', 'export {}')
  const flatRoute = verify()
  assert.equal(flatRoute.status, 1)
  assert.match(flatRoute.stderr, /頁面路徑須以業務語意命名/)
  rmSync(join(root, 'src/app/pages/account/repositories.$ownerId.tsx'))

  write('routes/index.tsx', 'export {}')
  const misplacedPage = verify()
  assert.equal(misplacedPage.status, 1)
  assert.match(misplacedPage.stderr, /頁面路由須置於具名 Page 或 Layout/)
  rmSync(join(root, 'src/routes/index.tsx'))

  write(
    'app/pages/account/account-page.tsx',
    "import { createFileRoute } from '@tanstack/react-router'; export const Route = createFileRoute('/api/wrong')({})",
  )
  const misplacedHttp = verify()
  assert.equal(misplacedHttp.status, 1)
  assert.match(misplacedHttp.stderr, /HTTP 與頁面 Route ID 必須符合掛載邊界/)
  write('app/pages/account/account-page.tsx', 'export {}')

  write('app/pages/account/account-route.tsx', 'export {}')
  write('app/pages/settings/settings-page.tsx', "import '../account/account-route'")
  const reverseImport = verify()
  assert.equal(reverseImport.status, 1)
  assert.match(reverseImport.stderr, /app-no-file-route-import/)
})

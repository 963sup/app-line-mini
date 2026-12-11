import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'

test('UI 邊界檢查拒絕跨領域私有匯入和組裝層直接寫入', (t) => {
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
  const route = 'routes/index.tsx'
  const account = 'app/features/account/index.ts'
  write('contexts/account/contracts/index.ts', 'export type Account = string')
  write(account, 'export const account = "account"')
  write('app/features/project/index.ts', 'export const project = "project"')
  write(route, "import { account } from '../app/features/account'\nexport { account }")
  const valid = verify()
  assert.equal(valid.status, 0, valid.stderr)

  for (const [path, source, diagnostic] of [
    [route, "import '../app/features/account/private'", /公開入口/],
    [account, "import '../project/private'", /公開入口/],
    [
      'app/layouts/workspace/workspace-layout.tsx',
      "import '../../pages/settings/settings-page'",
      /Layout 只組合共用 UI/,
    ],
    [
      'shadcn/components/button.tsx',
      "import '../../app/layouts/workspace/workspace-layout'",
      /違反架構依賴方向/,
    ],
    [
      'app/features/account/route.tsx',
      "import '../../pages/settings/settings-page'",
      /Feature 不可依賴頁面或版型/,
    ],
    [route, 'export const submit = () => fetch("/api/project/manage")', /應由具名 Feature 管理/],
  ] as const) {
    write('app/features/account/private.ts', 'export {}')
    write('app/features/project/private.ts', 'export {}')
    write('app/layouts/workspace/workspace-layout.tsx', 'export {}')
    write('app/pages/settings/settings-page.tsx', 'export {}')
    write(path, source)
    const result = verify()
    assert.equal(result.status, 1, path)
    assert.match(result.stderr, diagnostic)
    write(path, 'export {}')
  }
  assert.equal(verify().status, 0)
  write('routes/_mini-app/repositories.$ownerId.tsx', 'export {}')
  const flatRoute = verify()
  assert.equal(flatRoute.status, 1)
  assert.match(flatRoute.stderr, /Directory Routes/)
})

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
      [resolve('scripts/verify/architecture.ts'), join(root, 'src/contexts')],
      { encoding: 'utf8' },
    )
  const route = 'routes/index.tsx'
  const account = 'contexts/account/ui/index.ts'
  write(account, 'export const account = "account"')
  write('contexts/project/ui/index.ts', 'export const project = "project"')
  write(route, "import { account } from '../contexts/account/ui'\nexport { account }")
  assert.equal(verify().status, 0)

  for (const [path, source, restores] of [
    [route, "import '../contexts/account/ui/private'", "import '../contexts/account/ui'"],
    [account, "import '../../project/ui/private'", 'export const account = "account"'],
    ['layouts/shell.tsx', "import '../contexts/account/ui'", 'export {}'],
    ['shadcn/components/button.tsx', "import '../../layouts/shell'", 'export {}'],
    [
      'routes/_workspace/settings.tsx',
      "import { WorkspaceLayout as LocalLayout } from '../../layouts/workspace-layout'",
      'export {}',
    ],
    [route, 'export const submit = () => fetch("/api/project/manage")', 'export {}'],
  ]) {
    write(path, source)
    const result = verify()
    assert.equal(result.status, 1)
    assert.match(result.stderr, /AssertionError/)
    write(path, restores)
  }
  assert.equal(verify().status, 0)
})

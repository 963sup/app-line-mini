import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

test('產生的上下文只經公開契約協作', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'ddd-boundaries-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  function run(script, ...args) {
    return spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], {
      cwd,
      encoding: 'utf8',
    })
  }
  for (const name of ['upstream', 'downstream']) {
    const init = run('../../scripts/generate/context.ts', name)
    assert.equal(init.status, 0, init.stderr)
  }
  const root = join(cwd, 'src/contexts')
  for (const path of [
    'upstream/domain/entities',
    'upstream/contracts/events',
    'downstream/adapters/in/http',
    'downstream/adapters/out/persistence',
    'downstream/application/commands',
    'downstream/composition',
  ]) {
    mkdirSync(join(root, path), { recursive: true })
  }
  writeFileSync(join(root, 'upstream/domain/entities/internal.ts'), 'export type Internal = string')
  writeFileSync(join(root, 'upstream/contracts/events/notice.ts'), 'export type Notice = string')
  writeFileSync(
    join(root, 'upstream/contracts/index.ts'),
    "export type { Notice } from './events/notice'",
  )
  const adapter = join(root, 'downstream/adapters/in/http/input.ts')
  writeFileSync(adapter, "import type { Notice } from '../../../../upstream/contracts'")
  const check = () => run('../../scripts/verify/architecture.ts', root)
  const valid = check()
  assert.equal(valid.status, 0, valid.stderr)
  for (const ref of ['domain/entities/internal', 'contracts/events/notice']) {
    writeFileSync(adapter, `export * from '../../../../upstream/${ref}'`)
    const invalid = check()
    assert.equal(invalid.status, 1)
    assert.ok(invalid.stderr.includes(ref), invalid.stderr)
  }

  writeFileSync(adapter, "import '@/contexts/upstream/domain/entities/internal'")
  assert.equal(check().status, 1)
  writeFileSync(adapter, "import '@/contexts/upstream/contracts'")
  assert.equal(check().status, 0)

  const base = join(root, 'downstream')
  writeFileSync(join(base, 'application/commands/run.ts'), 'export const run = () => 1')
  writeFileSync(join(base, 'adapters/out/persistence/store.ts'), 'export const store = {}')
  writeFileSync(adapter, "import { run } from '../../../application/commands/run'")
  writeFileSync(
    join(base, 'composition/wire.ts'),
    ["import '../adapters/in/http/input'", "import '../adapters/out/persistence/store'"].join('\n'),
  )
  const wired = check()
  assert.equal(wired.status, 0, wired.stderr)
  writeFileSync(adapter, "import { store } from '../../out/persistence/store'")
  const bypass = check()
  assert.equal(bypass.status, 1)
  assert.ok(bypass.stderr.includes('../../out/persistence/store'), bypass.stderr)
  writeFileSync(adapter, 'export {}')
  writeFileSync(join(base, 'adapters/out/persistence/store.ts'), "import '../../in/http/input'")
  const reversed = check()
  assert.equal(reversed.status, 1)
  assert.ok(reversed.stderr.includes('../../in/http/input'), reversed.stderr)
  writeFileSync(join(base, 'adapters/out/persistence/store.ts'), 'export {}')
  mkdirSync(join(cwd, 'src/lib'), { recursive: true })
  writeFileSync(
    join(cwd, 'src/lib/shared.ts'),
    "export * from '../contexts/upstream/domain/entities/internal'",
  )
  const indirect = check()
  assert.equal(indirect.status, 1)
  assert.match(indirect.stderr, /shared.ts/)
})

import { decisionSummary } from '../../scripts/generate/feature-plan.ts'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

test('文件驗證涵蓋全庫 Markdown 與規則子章節', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'verify-docs-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const init = spawnSync('git', ['init', '-q'], { cwd, encoding: 'utf8' })
  assert.equal(init.status, 0, init.stderr)
  const verifier = fileURLToPath(new URL('../../scripts/verify/verify.ts', import.meta.url))
  const check = () => spawnSync(process.execPath, [verifier, 'docs'], { cwd, encoding: 'utf8' })
  const path = '.github/guide.mdx'
  mkdirSync(join(cwd, '.github'))
  writeFileSync(join(cwd, '.gitignore'), 'ignored.md\n')
  writeFileSync(join(cwd, 'ignored.md'), '## 測試規則\n\n- 缺少標記\n')
  const heading = '## 操作規則\n\n### 特殊情境\n\n'
  writeFileSync(join(cwd, path), heading + '- 缺少標記\n')
  const invalid = check()
  assert.notEqual(invalid.status, 0)
  assert.match(invalid.stderr, /\.github\/guide\.mdx:5 規則須以單一/)
  writeFileSync(join(cwd, path), heading + '- **MAY** 使用替代入口。\n\n## 參考\n\n- 入口範例\n')
  const valid = check()
  assert.equal(valid.status, 0, valid.stderr)
  writeFileSync(join(cwd, 'AGENTS.md'), '# 全庫\n\n- **MUST** 查證來源。\n')
  const guide = join(cwd, '.github/AGENTS.md')
  writeFileSync(guide, '# 本地\n\n- **SHOULD** 查證來源。\n')
  const duplicate = check()
  assert.notEqual(duplicate.status, 0)
  assert.match(duplicate.stderr, /\.github\/AGENTS\.md:3 重述 AGENTS\.md:3/)
  writeFileSync(guide, '# 本地\n\n- **MUST** 指定 CI 驗收入口。\n')
  const local = check()
  assert.equal(local.status, 0, local.stderr)
})

test('從提案到增量驗收：兩個入口、直接授權與不同事件的相同意圖', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'verify-operation-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const local = (path) => fileURLToPath(new URL(path, import.meta.url))
  const env = { ...process.env, VERIFY_BASE: 'HEAD' }
  delete env.NODE_TEST_CONTEXT
  const run = (cmd, ...args) =>
    spawnSync(cmd, args, {
      cwd,
      encoding: 'utf8',
      env,
    })
  function ok(result) {
    assert.equal(result.status, 0, result.stdout + result.stderr)
  }
  function save(path, text) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true })
    writeFileSync(join(cwd, path), text)
  }
  mkdirSync(join(cwd, 'scripts'), { recursive: true })
  symlinkSync(local('../../scripts/verify'), join(cwd, 'scripts/verify'), 'dir')
  const init = (option) => run(process.execPath, local('../../scripts/generate/context.ts'), option)
  ok(init('--strategy'))
  assert.deepEqual(readdirSync(join(cwd, 'src/contexts')), ['AGENTS.md'])
  ok(init('example'))
  // TypeScript fixture executes directly in Node 24. Each entrance supplies the same trusted actor shape.
  save('docs/architecture/tanstack.md', '# TanStack\n\n## 使用規則\n')
  const tsPath = 'src/contexts/example/application/commands/apply.ts'
  save(
    tsPath,
    `export function apply(actor: string, intent: string, effects: Set<string>) {
    if (actor !== 'allowed') throw new Error('denied')
    effects.add(intent)
  }`,
  )
  for (const channel of ['http', 'messaging']) {
    save(
      'src/contexts/example/adapters/in/' + channel + '/entry.ts',
      "import { apply } from '../../../application/commands/apply.ts'\n" +
        'export async function enter(actor: string, input: {event: string; intent: string}, effects: Set<string>) { apply(actor, input.intent, effects) }',
    )
  }
  save(
    'src/contexts/example/composition/apply-http.server.ts',
    "/** @publicHttpRoute /api/sample */\nexport { enter } from '../adapters/in/http/entry.ts'",
  )
  const route = 'src/routes/api/sample.ts'
  const validRoute =
    "export { enter } from '../../contexts/example/composition/apply-http.server.ts'"
  save(route, validRoute)
  const spec = 'tests/operation.test.mjs'
  save(
    spec,
    `import assert from 'node:assert/strict'
import { apply } from '../${tsPath}'
import { enter as http } from '../src/routes/api/sample.ts'
import { enter as message } from '../src/contexts/example/adapters/in/messaging/entry.ts'
const effects = new Set()
assert.throws(() => apply('denied', 'same', effects), /denied/)
assert.equal(effects.size, 0)
await Promise.all([http('allowed', {event:'1',intent:'same'}, effects), message('allowed', {event:'2',intent:'same'}, effects)])
assert.equal(effects.size, 1)
apply('allowed', 'next', effects)
assert.equal(effects.size, 2)`,
  )
  const contract = 'docs/features/example.apply.md'
  const template = readFileSync(
    local('../../scripts/generate/templates/documents/feature-contract.md'),
    'utf8',
  )
  const decisions = template
    .split('\n')
    .filter((row) => row.startsWith('|') && row.includes('| 〈'))
    .map((row) => row.slice(0, row.indexOf('| 〈')) + '| 測試情境 |')
    .join('\n')
  const plan = {
    context: 'example',
    operation: 'apply',
    title: '測試',
    kind: 'command',
    actor: 'line-user',
    audience: 'actor',
    resource: 'example',
    permission: 'allowed',
    fallback: 'deny',
    idempotency: { strategy: 'intent-key', fields: ['intent'], meaning: '目的相同' },
    domain: false,
    dependency: 'none',
    api: [],
    ui: false,
    richMenu: false,
    tests: false,
  }
  save('docs/features/example.apply.json', JSON.stringify(plan))
  const definition = `- 狀態：已實作\n- 用例：[用例](../../${tsPath})\n- 自動測試：[測試](../../${spec})\n${decisions}\n${decisionSummary(plan)}\n`
  const checkContract = () =>
    run(
      process.execPath,
      '--input-type=module',
      '-e',
      `import { verifyFeatures } from ${JSON.stringify(new URL('../../scripts/verify/contracts.ts', import.meta.url).href)}; verifyFeatures()`,
    )
  for (const productionEnabled of [false, true]) {
    const decision = { ...plan, productionEnabled }
    save('docs/features/example.apply.json', JSON.stringify(decision))
    const implemented = definition.replace(decisionSummary(plan), decisionSummary(decision))
    save(contract, implemented.replace('- 狀態：已實作', '- 狀態：提案'))
    const proposal = checkContract()
    if (productionEnabled) {
      assert.notEqual(proposal.status, 0)
      assert.match(proposal.stderr, /example\.apply 已啟用正式入口/)
    } else ok(proposal)
    save(contract, implemented)
    ok(checkContract())
  }
  save('docs/features/example.apply.json', JSON.stringify(plan))
  save(contract, definition)
  ok(run('git', 'init', '-q'))
  ok(run('git', 'add', '.'))
  ok(
    run(
      'git',
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      'commit',
      '-qm',
      'baseline',
    ),
  )
  save(contract, definition + '\n已複核\n')
  const verify = () => run(process.execPath, local('../../scripts/verify/verify.ts'), 'incremental')
  const incremental = verify()
  ok(incremental)
  assert.match(incremental.stdout, /增量：/)
  save(route, "import '../../contexts/example/adapters/out/persistence/store.ts'")
  save('src/contexts/example/adapters/out/persistence/store.ts', 'export {}')
  const invalidRoute = verify()
  assert.notEqual(invalidRoute.status, 0)
  assert.match(invalidRoute.stdout, /全量：/)
  assert.match(invalidRoute.stderr, /persistence\/store/)
  save(route, validRoute)
  save(contract, definition.replace(spec, 'tests/missing.test.mjs'))
  const missing = verify()
  assert.notEqual(missing.status, 0)
  assert.match(missing.stderr, /missing.test.mjs/)
  save(contract, definition)
  rmSync(join(cwd, 'src/contexts/example/adapters/out/persistence/store.ts'))
  save(spec, "throw new Error('expected regression sentinel')")
  const failing = verify()
  assert.notEqual(failing.status, 0)
  assert.match(failing.stdout + failing.stderr, /expected regression sentinel/)
})

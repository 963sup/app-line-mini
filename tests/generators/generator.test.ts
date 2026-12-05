import test from 'node:test'
import assert from 'node:assert/strict'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { checkDecision } from '../../scripts/verify/check-decision.ts'

test('產生提案和可執行測試，重跑保留內容，未填決策不能標為完成', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'line-feature-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  function run(script: string, ...args: string[]) {
    return spawnSync(process.execPath, [resolve(script), ...args], { cwd, encoding: 'utf8' })
  }
  assert.equal(run('scripts/generate/context.ts', '--strategy').status, 0)
  const architecture = join(cwd, 'docs/architecture')
  const design = readFileSync(join(architecture, 'strategic-design.md'), 'utf8')
  assert.equal(design, readFileSync('docs/architecture/strategic-design.md', 'utf8'))
  for (const term of [
    'Domain',
    'Subdomain',
    'Core Domain',
    'Supporting Subdomain',
    'Generic Subdomain',
    'Bounded Context',
    'Ubiquitous Language',
    'Context Mapping',
  ]) {
    assert.ok(design.includes('| ' + term + '（'), term)
  }
  const workflow = readFileSync(join(architecture, 'context-rules.md'), 'utf8')
  const diagrams = [...workflow.matchAll(/\]\(([^)]+\.png)\)/g)]
  assert.equal(diagrams.length, 4)
  for (const [, name] of diagrams) {
    assert.deepEqual(
      readFileSync(join(architecture, name)),
      readFileSync(join('docs/architecture', name)),
    )
  }
  writeFileSync(join(architecture, 'context-rules.md'), workflow + '\n本地驗收規則\n')
  const sharedPath = join(cwd, 'src/contexts/AGENTS.md')
  const shared = readFileSync(sharedPath, 'utf8')
  const headings = (body: string) => body.match(/^## .+$/gm)
  assert.deepEqual(headings(shared), headings(readFileSync('src/contexts/AGENTS.md', 'utf8')))
  assert.equal(
    readFileSync(join(cwd, 'docs/architecture/requirement-keywords.md'), 'utf8'),
    readFileSync('docs/architecture/requirement-keywords.md', 'utf8'),
  )
  assert.match(shared, /^### 〈提供者〉 × 〈消費者〉$/m)
  assert.doesNotMatch(shared, /^#### /m)
  const edited = shared.replace('### 〈提供者〉 × 〈消費者〉', '### Orders × Billing')
  writeFileSync(sharedPath, edited)
  assert.equal(run('scripts/generate/context.ts', 'orders').status, 0)
  const context = join(cwd, 'src/contexts/orders')
  assert.deepEqual(readdirSync(context).sort(), ['AGENTS.md', 'CONTEXT.md', 'language.md'])
  assert.equal(run('scripts/generate/context.ts', 'orders', 'ignored-typo').status, 1)
  assert.equal(existsSync(join(cwd, 'docs/architecture/feature-contract.md')), false)
  const generate = () => run('scripts/generate/feature.ts', 'orders', 'list-orders', 'query')
  assert.equal(generate().status, 0)
  assert.equal(readFileSync(sharedPath, 'utf8'), edited)
  assert.deepEqual(headings(readFileSync(join(cwd, 'src/contexts/orders/AGENTS.md'), 'utf8')), [
    '## 所有權與不變量',
    '## 驗收',
  ])
  const contract = join(cwd, 'docs/features/orders.list-orders.md')
  const original = readFileSync(contract, 'utf8')
  assert.ok(original.includes('](../architecture/context-rules.md#功能契約規則)'))
  assert.match(
    readFileSync(join(cwd, 'src/contexts/orders/CONTEXT.md'), 'utf8'),
    /\.\.\/\.\.\/\.\.\/docs\/architecture\/context-rules\.md/,
  )
  assert.match(readFileSync(join(architecture, 'context-rules.md'), 'utf8'), /本地驗收規則/)
  assert.ok(original.includes('](../../scripts/generate/feature.schema.json)'))
  assert.ok(original.includes('](../platform/line/feature-decision-model.md)'))
  assert.throws(() => checkDecision(contract, original), /未完成/)
  const json = join(cwd, 'docs/features/orders.list-orders.json')
  const compactJson = JSON.stringify(JSON.parse(readFileSync(json, 'utf8')))
  writeFileSync(json, compactJson)
  const useCase = join(cwd, 'src/contexts/orders/application/queries/list-orders.ts')
  const generated = readFileSync(useCase, 'utf8')
  const mtimes = () =>
    [contract, json, useCase].map((file) => statSync(file, { bigint: true }).mtimeNs)
  const before = mtimes()
  assert.equal(generate().status, 0)
  assert.equal(run('scripts/generate/feature.ts', json).status, 0)
  assert.deepEqual(mtimes(), before)
  assert.equal(readFileSync(json, 'utf8'), compactJson)
  assert.equal(readFileSync(contract, 'utf8'), original)
  assert.equal(
    run(join(cwd, 'src/contexts/orders/tests/application/list-orders.test.ts')).status,
    0,
  )
  const other = run('scripts/generate/feature.ts', 'orders', 'list-orders', 'command')
  assert.notEqual(other.status, 0)
  assert.match(other.stderr, /生成衝突.*orders.list-orders.json.*feature:sync/)
  writeFileSync(useCase, generated + '// 業務實作\n')
  assert.match(generate().stderr, /生成衝突.*list-orders.ts.*feature:sync/)
  assert.equal(readFileSync(useCase, 'utf8'), generated + '// 業務實作\n')
  rmSync(useCase)
  assert.match(generate().stderr, /生成衝突.*list-orders.ts.*feature:sync/)
  assert.equal(existsSync(useCase), false)
  rmSync(contract)
  writeFileSync(useCase, generated)
  assert.match(run('scripts/generate/feature.ts', json).stderr, /生成衝突.*feature:sync/)
  assert.equal(existsSync(contract), false)
})

test('Context 預檢拒絕父目錄衝突及符號連結，錯誤不留下部分文件', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'context-conflict-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = () =>
    spawnSync(process.execPath, [resolve('scripts/generate/context.ts'), 'orders'], {
      cwd,
      encoding: 'utf8',
    })
  writeFileSync(join(cwd, 'docs'), '手寫檔案')
  assert.notEqual(run().status, 0)
  assert.deepEqual(readdirSync(cwd), ['docs'])
  rmSync(join(cwd, 'docs'))
  mkdirSync(join(cwd, 'src/contexts'), { recursive: true })
  mkdirSync(join(cwd, 'other'))
  symlinkSync(join(cwd, 'other'), join(cwd, 'src/contexts/orders'), 'dir')
  assert.notEqual(run().status, 0)
  assert.deepEqual(readdirSync(join(cwd, 'other')), [])
  assert.deepEqual(readdirSync(join(cwd, 'src/contexts')), ['orders'])
  assert.equal(existsSync(join(cwd, 'docs')), false)
})

test('生成中途失敗保留其他寫入者的修改與替換，已刪除路徑不會中斷其餘復原', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'scaffold-rollback-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const writer = new URL('../../scripts/generate/scaffold-files.ts', import.meta.url)
  const result = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    import { writeScaffoldFiles } from ${JSON.stringify(writer.href)}
    const link = fs.linkSync
    fs.linkSync = (source, target) => {
      if (target === 'failed') {
        fs.writeFileSync('edited', 'handwritten')
        fs.unlinkSync('replaced')
        fs.writeFileSync('replaced', 'generated')
        fs.unlinkSync('missing')
        throw new Error('simulated publish failure')
      }
      link(source, target)
    }
    syncBuiltinESMExports()
    writeScaffoldFiles(new Map(['clean/first','edited','replaced','missing','failed'].map(path => [path,'generated'])), 'identical')
  `,
    ],
    { cwd, encoding: 'utf8' },
  )
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /simulated publish failure/)
  assert.match(result.stderr, /復原衝突/)
  for (const path of ['edited', 'replaced'])
    assert.match(result.stderr, new RegExp('變更的檔案 ' + path))
  assert.deepEqual(readdirSync(cwd).sort(), ['edited', 'replaced'])
  assert.equal(readFileSync(join(cwd, 'edited'), 'utf8'), 'handwritten')
  assert.equal(readFileSync(join(cwd, 'replaced'), 'utf8'), 'generated')
})

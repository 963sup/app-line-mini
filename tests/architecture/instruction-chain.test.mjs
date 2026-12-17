import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { checkInstructionChains } from './instruction-chain.ts'

void test('指令鏈分支獨立，覆蓋及空檔沿用 Codex 順序，容量以 UTF-8 位元組核對', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'instruction-chain-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  execFileSync('git', ['init', '--quiet', root])
  mkdirSync(join(root, 'src', 'nested'), { recursive: true })
  mkdirSync(join(root, '.github'))
  const put = (path, content) => writeFileSync(join(root, path), content)
  put('AGENTS.md', '本')
  put('.github/AGENTS.md', 'x'.repeat(32763))
  put('src/AGENTS.md', '地')
  put('src/nested/AGENTS.md', 'x'.repeat(32758))
  checkInstructionChains(root)
  put('src/nested/AGENTS.md', 'x'.repeat(32759))
  assert.throws(() => checkInstructionChains(root), /32769/)
  put('src/nested/AGENTS.override.md', '本層適用')
  checkInstructionChains(root)
  put('src/nested/AGENTS.override.md', '')
  checkInstructionChains(root)
  rmSync(join(root, 'src/nested/AGENTS.override.md'))
  assert.throws(() => checkInstructionChains(root), /32769/)
  put('src/nested/AGENTS.md', '[章程](CONTEXT.md)')
  assert.throws(() => checkInstructionChains(root), /CONTEXT.md/)
  put('src/nested/CONTEXT.md', '有效章程')
  checkInstructionChains(root)
  put('src/AGENTS.override.md', ' ')
  assert.throws(() => checkInstructionChains(root), /遮蔽必要指引/)
  rmSync(join(root, 'src/AGENTS.override.md'))
  put('src/nested/AGENTS.md', Buffer.from([0xff]))
  assert.throws(() => checkInstructionChains(root), /utf-8/i)
})

void test('指令引用經過 README 回到原指令才構成指令循環，錨點按實際標題核對', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'instruction-links-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  execFileSync('git', ['init', '--quiet', root])
  mkdirSync(join(root, 'src'))
  const put = (path, content) => writeFileSync(join(root, path), content)
  put('AGENTS.md', '- [入口](README.md#使用-api-1)')
  put('src/AGENTS.md', '# Source')
  put('README.md', '# 使用 API\n## 使用 `API`\n[詳情](src/README.md)\n\n`[示例](AGENTS.md)`')
  put('src/README.md', '[首頁](../README.md)')
  checkInstructionChains(root)
  put('src/README.md', '[規則](../AGENTS.md)')
  assert.throws(
    () => checkInstructionChains(root),
    /AGENTS\.md → README\.md → src\/README\.md → AGENTS\.md/,
  )
  put('src/README.md', '[首頁](../README.md#不存在)')
  assert.throws(() => checkInstructionChains(root), /src\/README\.md.*#不存在/)
  put('src/README.md', '# 自身\n[跳轉](#自身)')
  put('AGENTS.md', '[來源](src/AGENTS.md#missing)')
  assert.throws(() => checkInstructionChains(root), /AGENTS\.md.*#missing/)
  put('src/AGENTS.md', '# Source')
  put('AGENTS.md', '[來源](/src/AGENTS.md#source)')
  checkInstructionChains(root)
  put('src/AGENTS.md', '# Source\n[根](/AGENTS.md)')
  assert.throws(() => checkInstructionChains(root), /AGENTS\.md → src\/AGENTS\.md → AGENTS\.md/)
  put('src/AGENTS.md', '[不存在](/missing.md)')
  put('AGENTS.md', '# Root')
  assert.throws(() => checkInstructionChains(root), /src\/AGENTS\.md.*\/missing\.md/)
  put('src/AGENTS.md', '[不存在](/AGENTS.md#missing)')
  assert.throws(() => checkInstructionChains(root), /src\/AGENTS\.md.*#missing/)
})

void test('本地引用須有 Git 可見的目標，並辨識 HTML 錨點但排除程式碼範例', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'instruction-targets-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  execFileSync('git', ['init', '--quiet', root])
  mkdirSync(join(root, 'src'))
  const put = (path, content) => writeFileSync(join(root, path), content)
  put('AGENTS.md', '# Root')
  put('src/AGENTS.md', '[根](/AGENTS.md#root) [目錄](/src/) [外部](//example.org/x)')
  put('.gitignore', 'local.md\nlocal.txt\n')
  for (const file of ['local.md', 'local.txt']) {
    put(file, '# local')
    put('README.md', '[本機](' + file + ')')
    assert.throws(() => checkInstructionChains(root), /README\.md.*local/)
  }
  put('README.md', '[詳情](src/README.md#details) [行內](src/README.md#段落)')
  put('src/README.md', '<a name="details"></a>\n\n正文 <a name=\'段落\'></a>')
  checkInstructionChains(root)
  put('src/README.md', '`<a name="details"></a>`\n\n正文 <a name="段落"></a>')
  assert.throws(() => checkInstructionChains(root), /README\.md.*#details/)
})

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { checkInstructionChains } from './instruction-chain.ts'

test('指令鏈分支獨立，覆蓋及空檔沿用 Codex 順序，容量以 UTF-8 位元組核對', (t) => {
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

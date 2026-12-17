import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { globSync, lstatSync, readFileSync } from 'node:fs'

// 純測試清冊只收錄已檢閱的無外部服務案例；未分類的新測試預設進隔離套件。
const pureFiles = JSON.parse(readFileSync(new URL('./pure-tests.json', import.meta.url), 'utf8'))
const allFiles = globSync(['src/**/*.test.{ts,mjs,js}', 'tests/**/*.test.{ts,mjs,js}'])
  .filter((file) => lstatSync(file).isFile())
  .map((file) => file.replaceAll('\\', '/'))
  .sort()
assert.ok(allFiles.length, '找不到 Node 測試')
const pure = new Set(pureFiles)
assert.equal(pure.size, pureFiles.length, '純測試清冊不可重複')
for (const file of pure) assert.ok(allFiles.includes(file), '純測試清冊失效：' + file)

const [suite, ...options] = process.argv.slice(2)
assert.ok(
  suite === 'pure' || suite === 'integration' || suite === 'all',
  '用法：node scripts/verify/node.mjs pure|integration|all [--list]',
)
assert.ok(
  options.length === 0 || (options.length === 1 && options[0] === '--list'),
  '僅支援 --list',
)
const files =
  suite === 'all' ? allFiles : allFiles.filter((file) => pure.has(file) === (suite === 'pure'))
assert.ok(files.length, '測試組別不得為空：' + suite)
if (options.includes('--list')) {
  console.log(files.join('\n'))
} else {
  console.log(suite + ' · ' + files.length + ' 個 Node 測試檔')
  // 整合組即使直接呼叫亦須先通過原有 Emulator guard。
  const args = [
    '--test',
    '--test-concurrency=4',
    ...(suite === 'pure' ? [] : ['--test-global-setup=./tests/support/node-suite.ts']),
    '--',
    ...files,
  ]
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.signal) console.error('Node 測試因 ' + result.signal + ' 結束')
  process.exitCode = result.status ?? 1
}

import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, relative, resolve } from 'node:path'
import { readApiRoutes, readOperationContracts } from './operation-contracts.ts'

const api = 'src/routes/api'
const readme = api + '/README.md'
const check = process.argv[2] === '--check'

function link(file: string, label = basename(file)) {
  return '[' + label + '](' + relative(api, file).split('/').map(encodeURIComponent).join('/') + ')'
}

const contracts = new Map<string, Array<string>>()
for (const operation of readOperationContracts()) {
  if (!operation.endpoint) continue
  const entries = contracts.get(operation.endpoint) ?? []
  entries.push(link(operation.file, operation.id))
  contracts.set(operation.endpoint, entries)
}

const rows = []
for (const { file, ast, path, handlers } of readApiRoutes()) {
  const modules = new Set()
  for (const node of ast) {
    if (
      !['ImportDeclaration', 'ImportExpression'].includes(node.type) ||
      node.importKind === 'type'
    )
      continue
    const source = node.source.value
    if (
      typeof source !== 'string' ||
      !source.startsWith('.') ||
      !/\.server(?:\.tsx?)?$/.test(source)
    )
      continue
    const target = resolve(dirname(file), source)
    const resolved = existsSync(target) ? target : target + '.ts'
    assert.ok(existsSync(resolved), '找不到服務端模組 ' + target)
    modules.add(link(resolved))
  }
  for (const handler of handlers.properties) {
    const method = handler.key?.name ?? handler.key?.value
    assert.ok(
      typeof method === 'string' && /^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS|ANY)$/.test(method),
      file + ' 無法辨識 HTTP 方法',
    )
    const contract = contracts.get(method + ' ' + path)?.join('、') ?? '—'
    rows.push(
      '| ' +
        [
          method,
          link(file, '`' + path + '`'),
          [...modules].join('、') || '見 Route',
          contract,
        ].join(' | ') +
        ' |',
    )
  }
}

const content = [
  '# HTTP API 路由對照表',
  '',
  '[現行架構 · 服務端 Query 與 Command](../../../docs/development/architecture.md#服務端-query-與-command)',
  '',
  '由 `pnpm docs:api` 產生。每列對應一個 HTTP 方法，Path 連到 Route。「服務端模組」列出該 Route 直接匯入的服務端模組。「契約」依 Method 與 Path 對應至具名 Operation Contract，尚無對應時顯示「—」。本表提供來源導覽，行為驗收見各操作的測試。',
  '',
  '<a id="diagram-overview"></a>',
  '',
  '```mermaid',
  'flowchart TD',
  '    HTTP["HTTP API · Method / Path"] --> Route["Route"]',
  '    Route --> Handler["Handler · 輸入與回應"]',
  '    Handler --> Contract["公開 Operation Contract"]',
  '    Handler --> Bootstrap["Bootstrap · 可信主體及來源用例"]',
  '```',
  '',
  '| Method | Path／Route | 服務端模組 | 契約 |',
  '| --- | --- | --- | --- |',
  ...rows,
  '',
  '維護流程見 [Operation 開發指南](../../../docs/development/operations.md)。',
  '',
].join('\n')

if (check) {
  if (!existsSync(readme) || readFileSync(readme, 'utf8') !== content) {
    console.error('API 路由對照表需要更新，請執行 pnpm docs:api')
    process.exitCode = 1
  }
} else {
  writeFileSync(readme, content)
}

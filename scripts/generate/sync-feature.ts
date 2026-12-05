import { withContractOwnership } from './components/public-contract.ts'
import { applyFeatureSync, readSyncTarget, recoverFeatureSync } from './sync-files.ts'
import { checkFeaturePlan } from './check-feature-plan.ts'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import {
  componentSummary,
  decisionSummary,
  key,
  operationDir,
  paths,
  plannedComponents,
  readCatalog,
} from './feature-plan.ts'
import { registrations, renderFeature } from './render-feature.ts'

if (process.argv[2] === '--recover') {
  assert.equal(process.argv.length, 3, '用法：pnpm feature:sync --recover')
  recoverFeatureSync()
  console.log('已復原中斷的同步')
  process.exit(0)
}
const catalog = readCatalog()
const d = catalog.find((item) => key(item) === process.argv[2])
assert.ok(d, '用法：pnpm feature:sync <context.operation>')
const p = paths(d)
const rendered = renderFeature(d)
const marker = '// feature:new registration ' + key(d) + '\n'
const changes = new Map<string, string>()
const decisionFile = operationDir + '/' + key(d) + '.json'
const decisionSource = readSyncTarget(decisionFile)
assert.ok(decisionSource, '缺少功能契約 ' + decisionFile)
assert.deepEqual(JSON.parse(decisionSource), d, '功能契約已變更 ' + decisionFile)
const observed = new Map<string, string | undefined>([[decisionFile, decisionSource]])
for (const [path, content] of rendered) {
  const before = readSyncTarget(path)
  observed.set(path, before)
  if (before === undefined) changes.set(path, content)
  else if (path === p.composition && d.chat?.action === 'private-command') {
    // An existing starter may predate the chat entrance. Preserve edited compositions.
    const previous = renderFeature({ ...d, chat: undefined }).get(path)
    if (previous !== undefined && before === previous) changes.set(path, content)
  } else if (registrations.some((role) => p[role] === path)) {
    assert.ok(before.startsWith(marker), '保留既有手寫檔：' + path)
    changes.set(path, content)
  }
}
const doc = operationDir + '/' + key(d) + '.md'
const markdown = readSyncTarget(doc)
assert.ok(markdown, '缺少功能契約文件 ' + doc)
observed.set(doc, markdown)
const block = /<!-- decision:start -->[\s\S]*?<!-- decision:end -->/
const previousSummary = markdown.match(block)?.[0]
assert.ok(previousSummary, '缺少決策摘要區塊')
const previousRows = new Set(previousSummary.split('\n'))
for (const component of plannedComponents(d)) {
  if (component.reuse) continue
  assert.ok(
    !existsSync(component.path) || previousRows.has(componentSummary(component)),
    key(d) + ' 構件與既有檔案衝突：' + component.path,
  )
}
changes.set(
  doc,
  markdown.replace(block, () => decisionSummary(d)),
)
// A deselected HTTP/RPC or chat registration must stop accepting traffic.
const stale = (readdirSync('src', { recursive: true }) as string[])
  .filter((path) => /\.tsx?$/.test(path))
  .map((path) => 'src/' + path)
  .filter((path) => {
    if (Object.values(p).includes(path)) return false
    const before = readSyncTarget(path)
    if (!before?.startsWith(marker)) return false
    observed.set(path, before)
    return true
  })
for (const path of stale) {
  const consumer = catalog.find(
    (item) => key(item) !== key(d) && Object.values(item.reuse ?? {}).includes(path),
  )
  assert.ok(
    !consumer,
    key(d) + ' 無法移除仍由 ' + (consumer && key(consumer)) + ' 使用的接線：' + path,
  )
}
checkFeaturePlan(d, rendered, changes, stale)
const write = () =>
  applyFeatureSync(observed, changes, stale, d.components?.length ? d.context : undefined)
if (d.components?.length) {
  withContractOwnership(d.context, () => {
    plannedComponents(d)
    write()
  })
} else write()
console.log('已同步 ' + key(d))

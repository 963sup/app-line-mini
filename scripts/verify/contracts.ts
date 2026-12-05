import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import {
  key,
  operationDir,
  paths,
  plannedComponents,
  readCatalog,
  decisionSummary,
  type Role,
} from '../generate/feature-plan.ts'
import { registrations, renderFeature } from '../generate/render-feature.ts'

export function verifyFeatures() {
  const catalog = readCatalog()
  const ids = new Set(catalog.map(key))
  const wired = new Set<string>()
  for (const d of catalog) {
    const doc = readFileSync(operationDir + '/' + key(d) + '.md', 'utf8')
    assert.ok(doc.includes(decisionSummary(d)), key(d) + ' 的決策摘要不同步')
    const p = paths(d)
    const implemented = /^- 狀態：已實作$/m.test(doc)
    assert.ok(
      !d.productionEnabled || implemented,
      key(d) + ' 已啟用正式入口；請完成驗收並標為已實作，或關閉 productionEnabled',
    )
    if (implemented) {
      for (const value of [d.resource, d.permission, d.fallback, d.idempotency?.meaning])
        assert.ok(!value?.includes('待填'), key(d) + ' 需要實際的業務決策')
      const line = (field: string) =>
        doc.split('\n').find((row) => row.startsWith('- ' + field + '：'))
      if (p.useCase)
        assert.ok(line('用例')?.includes('../../' + p.useCase + ')'), '用例與契約不符 ' + key(d))
      if (p.test)
        assert.ok(line('自動測試')?.includes('../../' + p.test + ')'), '測試與契約不符 ' + key(d))
    }
    for (const { path } of plannedComponents(d))
      assert.ok(statSync(path, { throwIfNoEntry: false })?.isFile(), key(d) + ' 缺少構件：' + path)
    const rendered = renderFeature(d)
    for (const [role, path] of Object.entries(p)) {
      assert.ok(existsSync(path) && statSync(path).isFile(), key(d) + ' 缺少 ' + path)
      if (d.reuse?.[role as Role]) continue
      if (registrations.some((r) => r === role)) {
        wired.add(path)
        assert.equal(readFileSync(path, 'utf8'), rendered.get(path), '接線漂移 ' + path)
      } else if (implemented) {
        const source = readFileSync(path, 'utf8')
        assert.ok(
          !source.includes('操作仍在提案階段') &&
            !(role === 'test' && source === rendered.get(path)),
          path + ' 仍是草稿',
        )
      }
    }
  }
  if (existsSync(operationDir))
    for (const file of readdirSync(operationDir)) {
      if (file.endsWith('.md') && file !== 'feature-contract.md')
        assert.ok(ids.has(file.slice(0, -3)), '缺少決策 JSON：' + file)
    }
  for (const path of readdirSync('src', { recursive: true }) as string[]) {
    if (!/\.tsx?$/.test(path)) continue
    const file = 'src/' + path
    if (
      path.endsWith('.line.ts') ||
      readFileSync(file, 'utf8').startsWith('// feature:new registration')
    ) {
      assert.ok(wired.has(file), '未宣告的接線 ' + file)
    }
  }
  return new Map(catalog.map((d) => [key(d), d]))
}

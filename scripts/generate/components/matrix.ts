import { parseSync } from 'vite'
import { components, componentDecision, selectionRules } from './catalog.ts'
import { planComponent } from './plan.ts'

export function componentMatrix() {
  const rows = [
    '# 架構構件驗收矩陣',
    '',
    '本表由構件目錄生成。執行 `pnpm component:new --describe <kind>` 可取得具體 TypeScript 契約與生成範例。更新目錄後執行 `node scripts/generate/component.ts --matrix > docs/architecture/component-matrix.md`。',
    '',
    '每列以所有者與業務名稱定位一個可編輯檔案。路徑中的 `example` 是所有者，`business-name` 是呼叫者提供的名稱。構件的公開範圍預設為模組內匯出；跨域公開 API 由提供方明確登記。外部操作所需的埠、驗證器與傳輸依賴見該類型的簽章。',
    '',
    '每次 CI 在暫存專案逐項生成，並檢查批次組合、重跑、架構與 TypeScript 編譯。下表最後一欄是使用該構件時要驗證的行為。',
    '',
    '| 生成模式 | 操作與驗收 |',
    '| --- | --- |',
    '| 戰略設計與 Context | `context:new --strategy` 產生共用工作表；`context:new <context>` 產生章程、通用語言及本地規範。[策略定義](strategic-design.md) · [隔離測試](../../tests/generators/generator.test.ts) |',
    '| 單一與批次構件 | `component:new context contract value-object contract-amount`。同一所有者可追加多組 `kind name`。通過預檢後建立檔案；既有手寫檔衝突時保留整批原狀。[生成與編譯驗收](../../tests/generators/components.test.ts) |',
    '| 型別化輸出埠 | `component:new context contract persistence contract-documents --implements repository contract-store` 以具體 Adapter 實作 Port；生成前編譯兩端簽章。[手寫與生成埠驗收](../../tests/generators/component-binding.test.ts) |',
    '| 跨域公開型別 | `component:new --public contract dto contract-summary` 生成提供方的型別與明確匯出。[消費端驗收](../../tests/generators/public-contract.test.ts) |',
    '| 垂直切片 | `feature:new <decision.json>` 以契約宣告入口與構件；`feature:sync <context.operation>` 重建接線，保留領域程式。[正式入口往返驗收](../../tests/generators/feature-components.test.ts) |',
    '| 增量擴充 | 在既有 Context 生成具名構件，在具名 Integration 生成技術能力，如 `component:new integration line api-client reporting-client`。以模組匯出或明確公開契約接線。[核心構件驗收](../../tests/generators/core-components.test.ts) · [邊界與基礎設施驗收](../../tests/generators/edge-components.test.ts) |',
    '',
    '| 架構層級 | 省略、重用、擴充與拆分判準 |',
    '| --- | --- |',
    ...Object.entries(selectionRules).map(([layer, rule]) => '| ' + layer + ' | ' + rule + ' |'),
    '',
    '| 構件 | 層級與組合 | 生成位置 | 模組匯出 | 適用條件與責任 | 驗收條件 |',
    '| --- | --- | --- | --- | --- | --- |',
  ]
  for (const [kind, item] of Object.entries(components)) {
    const { path, source } = planComponent(
      item.owner ?? 'context',
      'example',
      kind,
      'business-name',
    )
    const cell = (value: string) => value.replaceAll('|', '\\|').replaceAll('\n', ' ')
    const exports = parseSync(path, source).module.staticExports.flatMap((entry) =>
      entry.entries.map(
        (symbol) => '`' + (symbol.isType ? 'type ' : '') + symbol.exportName.name + '`',
      ),
    )
    const decision = componentDecision(kind)
    const binding = item.implementsPort
      ? ' 可用 `--implements ' + item.implementsPort.kind + '`。'
      : ''
    rows.push(
      [
        '',
        '`' + kind + '`',
        decision.layer +
          (decision.publishable ? ' · 可發布型別' : '') +
          (decision.staticView ? ' · 可用於靜態展示' : ''),
        '`' + path + '`',
        exports.join('、'),
        cell(item.purpose) + binding,
        cell(item.acceptance),
        '',
      ]
        .join(' | ')
        .trim(),
    )
  }
  return rows.join('\n') + '\n'
}

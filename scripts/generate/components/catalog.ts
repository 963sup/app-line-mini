import assert from 'node:assert/strict'
import { coreComponents } from './core.ts'
import { edgeComponents } from './edges.ts'
import type { ComponentDefinition } from './definition.ts'

for (const kind of Object.keys(coreComponents)) {
  assert.ok(!Object.hasOwn(edgeComponents, kind), '構件重複登記：' + kind)
}
export const components: Readonly<Record<string, ComponentDefinition>> = {
  ...coreComponents,
  ...edgeComponents,
}

// These application-owned abstractions are physically beside outbound ports.
function componentLayer(item: ComponentDefinition) {
  const dir = item.directory
  if (dir === 'application/ports/in') return 'Inbound Ports'
  if (item.outboundPort) return 'Outbound Ports'
  if (dir.startsWith('application/')) return 'Application Layer'
  if (dir.startsWith('domain/')) return 'Domain Layer'
  if (dir === 'ui' || dir === 'adapters/in') return 'Driving Adapters'
  if (dir === 'composition') return 'Composition Root'
  assert.ok(dir === 'adapters/out' || item.owner === 'integration', '未登記的架構位置：' + dir)
  return 'Driven Adapters / Infrastructure'
}

export const selectionRules = {
  'Driving Adapters':
    '同一傳輸與用例沿用入口。僅呈現方式變更時擴充 Presenter 或 UI；新協定才增加 Adapter，使用相同的用例。',
  'Inbound Ports':
    '已有可直接呼叫的公開用例時沿用其簽章。需要隔離兩端或替換實作時才獨立定義；所有入口共用同一操作語意。',
  'Application Layer':
    '以具名意圖、授權及交易結果辨識用例。同一意圖沿用既有處理器；不同結果或交易邊界才獨立。單步交易可略過流程管理。',
  'Domain Layer':
    '同一事實與不變量由原模型擴充。值依內容比較，實體依身分辨認；只有必須原子變更的狀態才組成聚合。',
  'Outbound Ports':
    '依內層呼叫者需要的保證重用埠。僅供應者更換時新增 Adapter；能力契約或一致性保證不同時另立埠。',
  'Driven Adapters / Infrastructure':
    '同一技術與語意的 Adapter 可重用。SDK 更新由其 Integration 承接；只有不同協定、儲存語意或失敗處理才分開。',
  'Composition Root':
    '既有組裝點負責相同程序生命週期；增加依賴時在原處注入。不同執行入口、啟停或作用域才另建組裝點。',
}

export function componentDecision(kind: string) {
  assert.ok(Object.hasOwn(components, kind), '未登記的構件：' + kind)
  const item = components[kind]
  const dir = item.directory
  const layer = componentLayer(item)
  const publishable =
    ['application/ports/in', 'application/ports/out'].includes(dir) || item.publicDataType === true
  const staticView = item.staticView === true
  return {
    layer,
    publishable,
    staticView,
    when: item.purpose,
    selection: selectionRules[layer],
    acceptance: item.acceptance,
    port: item.implementsPort?.kind,
  }
}

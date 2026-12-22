/*
# 專案寫入的版本競爭與重送

## Purpose

專案寫入的版本競爭與重送。避免過期關閉指令被再次接受。

```ts
changeProjectLifecycle(undefined, true, 0) // → no valid transition
changeProjectVisibility(project, sameVisibility, immediatelyPreviousVersion) // → replay without version increment
```

## Scope

同一專案各自獨立的生命週期與公開設定版次，另檢查建立及改名共用的標題正規化。

## Laws

### PRJ-REV-01

專案關閉與重開只接受當前版本的狀態改變。公開設定可接受緊接前版的相同意圖且不再遞增。零版沒有前版，版本不可溢位。

## Authority

PRJ-REV-01 依據 [來源契約](../../../docs/domain/project.model.md#model)。

## Invariants

專案關閉與重開只接受當前版本的狀態改變。

## State Transitions

兩次相同命令競爭同一版本，生命週期只接受首次，公開設定重送沿用首次結果。

## Edge Cases

初版關閉、重開、最後可寫版本、版本耗盡。

## Counterexamples

校準刻意模擬過期關閉指令被再次接受，應由 PRJ-REV-01 捕獲。

## Known Limitations

不涵蓋持久化鎖、Owner 授權或跨專案版本比較。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  changeProjectLifecycle as lifecycle,
  projectTitle,
  changeProjectVisibility as visibility,
} from '../../../src/contexts/collaboration/domain/project-planning-project.aggregate.ts'
import {
  canAdvanceVersion,
  isImmediateVersionSuccessor,
} from '../../../src/core/resource/resource-version.core.ts'

const max = Number.MAX_SAFE_INTEGER
const title = 'x'.repeat(512)
const versions = [-1, 0, 1, 1.5, max - 1, max, max + 1]
const law = 'PRJ-REV-01'
const histories = fc.tuple(
  fc.oneof(fc.integer({ min: 0, max: 1000 }), fc.constantFrom(max - 1, max)),
  fc.boolean(),
)
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '專案關閉與重開只接受當前版本的狀態改變。公開設定可接受緊接前版的相同意圖且不再遞增。零版沒有前版，版本不可溢位。',
    authority: 'docs/domain/project.model.md#model',
    limits: '不涵蓋持久化鎖、Owner 授權或跨專案版本比較。',
  },
  owns: [
    'src/contexts/collaboration/domain/project-planning-project.aggregate.ts#projectTitle',
    'src/contexts/collaboration/domain/project-planning-project.aggregate.ts#changeProjectLifecycle',
    'src/contexts/collaboration/domain/project-planning-project.aggregate.ts#changeProjectVisibility',
    'src/core/resource/resource-version.core.ts#canAdvanceVersion',
    'src/core/resource/resource-version.core.ts#isImmediateVersionSuccessor',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [
      { name: '初版關閉', history: [0, false] },
      { name: '重開', history: [1, true] },
      { name: '最後可寫版本', history: [max - 1, true] },
      { name: '版本耗盡', history: [max, false] },
    ],
  },
  model(h) {
    const [v, state] = h
    const next = v === max ? null : v + 1
    const closed = next === null ? null : { closed: !state, version: next }
    const visible = next === null ? null : { visible: !state, version: next }
    const current = { visible: state, version: v }
    return {
      titles: [null, null, null, 'a', title, null],
      advance: [false, true, true, false, true, false, false],
      adjacent: [false, true, true, false, true, false, false],
      life: [closed, null, null, null, null],
      access: [
        visible,
        visible,
        v === 0 ? null : current,
        null,
        null,
        next === null ? null : { visible: state, version: next },
      ],
      initial: [null, null, { closed: true, version: 1 }, { visible: true, version: 1 }],
    }
  },
  driver(h, observe) {
    try {
      const [v, state] = h
      const l = { closed: state, version: v },
        a = { visible: state, version: v }
      const closed = lifecycle(l, !state, v),
        visible = visibility(a, !state, v)
      observe('result', {
        titles: [undefined, 42, ' ', ' a ', title, title + 'x'].map((t) => projectTitle(t) ?? null),
        advance: versions.map(canAdvanceVersion),
        adjacent: versions.map((p) => isImmediateVersionSuccessor(p + 1, p)),
        life: [
          closed,
          closed && lifecycle(closed, !state, v),
          lifecycle(l, state, v),
          lifecycle(l, !state, v - 1),
          lifecycle(l, !state, v + 1),
        ].map((x) => x ?? null),
        access: [
          visible,
          visible && visibility(visible, !state, v),
          visibility(a, state, v - 1),
          visibility(a, !state, v - 1),
          visibility(a, state, v - 2),
          visibility(a, state, v),
        ].map((x) => x ?? null),
        initial: [
          lifecycle(undefined, false, 0) ?? null,
          visibility(undefined, true, 1) ?? null,
          lifecycle(undefined, true, 0),
          visibility(undefined, true, 0),
        ],
      })
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '過期關閉指令被再次接受',
      law,
      history: { fixed: '初版關閉' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as { life: Array<unknown> }
        value.life[1] = value.life[0]
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})

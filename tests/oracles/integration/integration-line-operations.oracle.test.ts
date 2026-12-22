/*
# LINE 操作、身分與來源決策

## Purpose

驗證已認證主體的選用與必要身分綁定判定。公開入口的拒絕及來源效果由獨立整合測試驗證。

```ts
matchesExpectedSubject('viewer', 'other') // → false
matchesRequiredSubject('viewer', undefined) // → false
```

## Scope

Oracle 直接呼叫 matchesExpectedSubject 與 matchesRequiredSubject，使用四個列舉輸入，在 actor checkpoint 比較兩個布林判定。十二個 RPC 動作及一個 HTTP 相容入口由 tests/properties/properties-line-operations.test.ts 以合成 principal、記憶體 Port 和框架註冊替身另行驗證。

## Laws

### LINE-ACTOR-01

身分綁定若有提供就必須符合登入者。摘要操作必須提供綁定。身分衝突不得讀取受保護資料或產生寫入。

## Authority

[操作清冊](../../development/operations.md) · [群組互動](../../design/line/SPEC.md) · [Human 與 Intangible](../../../docs/domain/resource.invariants.md#ports)

## Invariants

下表每列以 LINE-ACTOR-01 為共同條件。最後一欄是獨立入口整合測試 `tests/properties/properties-line-operations.test.ts` 的行為案例，涵蓋該條件以外的來源規則。

| Operation 或 HTTP 路徑                    | 來源不變量                                                   | 驗證案例                |
| ----------------------------------------- | ------------------------------------------------------------ | ----------------------- |
| interaction.groupBinding.bind             | 重複有效綁定不得建立第二筆                                   | binding lifecycle       |
| interaction.groupBinding.inspect          | 只列目前歸屬世代                                             | binding lifecycle       |
| interaction.groupBinding.setState         | 同狀態重送不增加異動                                         | binding lifecycle       |
| interaction.groupBinding.setCapability    | 同能力重送不增加異動                                         | binding lifecycle       |
| interaction.groupBinding.remove           | 移除後不可見，再移除回報不存在                               | binding lifecycle       |
| repository.activity.checkIn               | 相同意圖只產生一次簽到                                       | participation lifecycle |
| repository.activity.checkOut              | 只結束本人有效場次一次                                       | participation lifecycle |
| repository.activity.list                  | 一般成員查詢限定本人                                         | participation lifecycle |
| repository.activity.participation         | 參與者與日統計共用本人範圍                                   | participation lifecycle |
| conversation.digestSubscription.read      | 讀取不改版本                                                 | digest lifecycle        |
| conversation.digestSubscription.subscribe | 相同重送不重排，舊版本衝突                                   | digest lifecycle        |
| conversation.digestSubscription.cancel    | 取消後讀回無下一次，重送不增版                               | digest lifecycle        |
| POST /api/line/group-notifications        | Project 與 Repository 共用具名契約，拒絕缺少 resource 的請求 | compatibility           |

## State Transitions

綁定、停用、移除。建立及結束場次。訂閱、取消並重讀版本。

## Edge Cases

失效世代、身分不符、錯誤場次、過期訂閱與無效請求。

## Counterexamples

校準將錯誤主體改成允許。各入口另驗證拒絕後沒有來源效果。

## Known Limitations

來源資格以測試資料提供。不涵蓋實際登入、框架網路傳輸、Firestore 並行交易、LINE 派送或裝置。身分法則的變異範圍限共用判定，其他案例屬入口整合測試。

## Unresolved Design Decisions

本範圍無待決事項。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  matchesExpectedSubject,
  matchesRequiredSubject,
} from '../../../src/core/authorization/authorization-expected-subject.core.ts'

// The four contract cases state expected decisions independently of the production predicates.
const law = 'LINE-ACTOR-01'
type Case = { value?: string; optional: boolean; required: boolean }
oracleProperty<Case, unknown>({
  id: law,
  owns: [
    'src/core/authorization/authorization-expected-subject.core.ts#matchesExpectedSubject',
    'src/core/authorization/authorization-expected-subject.core.ts#matchesRequiredSubject',
  ],
  law: {
    statement: 'Optional and required actor bindings preserve identity',
    authority: 'docs/development/operations.md',
    limits: 'Verified principal supplied',
  },
  histories: [
    { optional: true, required: false },
    { value: 'viewer', optional: true, required: true },
    { value: 'other', optional: false, required: false },
    { value: '', optional: false, required: false },
  ],
  label: (s) => JSON.stringify(s),
  model: ({ optional, required }) => [optional, required],
  driver({ value }, observe) {
    observe('actor', [
      matchesExpectedSubject('viewer', value),
      matchesRequiredSubject('viewer', value),
    ])
  },
  check: (_, trace, expected) =>
    differs('actor', law, trace, [{ checkpoint: 'actor', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong actor accepted',
      law,
      history: { enumerated: 2 },
      corrupt: () => [{ checkpoint: 'actor', value: [true, true] }],
    },
  ],
})

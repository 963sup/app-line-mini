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

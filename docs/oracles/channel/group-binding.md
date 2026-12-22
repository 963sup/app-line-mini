# 群組綁定世代與生效窗口

## Purpose

保護 IAM 移交 Channel 前的授權時序。

```ts
matchesBindingScope(binding, scope) // → false when owner or generation differs
changeBinding(binding, sameChange, 9) // → preserves the original effective window
```

## Scope

比對歸屬、建立綁定、變更狀態與能力的純決策。

## Laws

### BIND-01

只有同一歸屬與世代才匹配。首次啟用和恢復以決策時間開始，重送相同設定不得重設生效窗口。

## Authority

IAM Group Binding，ADR-0002 與 RG-06、RG-07。

## Invariants

保留未變更能力與原始證據。無變化時不產生寫入意圖。

## State Transitions

建立、停用、恢復、開啟及關閉個別能力。

## Edge Cases

包含舊版缺少世代、時間零與跨擁有者。

## Counterexamples

只比對 owner 會接受重建前的綁定。重送啟用會錯誤截斷已有效的窗口。

## Known Limitations

不涵蓋 Firestore 提交、離群證據與命令授權。

## Unresolved Design Decisions

移交前保留既有雙方均無世代的相容行為。

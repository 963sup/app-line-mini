# 儲存庫變更政策

## Purpose

擁有者調整變更與衍生副本政策時，各入口須保留相同決策。

```ts
repositoryPatch({ ...changes, expectedVersion: 0 }) // → specified settings are updated, omitted settings retain their behavior
```

## Scope

版本化設定輸入與儲存庫狀態投影。

## Laws

### REPO-SETTINGS-01

省略沿用既有允許行為，明確停用只影響指定功能。更新必須附版本。

## Authority

scripts/operation/operation-openapi.tool.ts 的企業治理對照與儲存庫擁有者設定規則。

## Invariants

明確的 false 不能因轉換而消失。合併標題、摘要與提案資格必須保留設定，未指定時沿用原提案標題與空摘要。

## State Transitions

預設允許，停用，再啟用。

## Edge Cases

零版本與缺少版本。

## Counterexamples

忽略停用會在重新讀取時恢復允許。

## Known Limitations

交易拒絕與收據由命令測試驗證。

## Unresolved Design Decisions

無。

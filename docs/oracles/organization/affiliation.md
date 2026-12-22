# 企業歸附與團隊連結世代

## Purpose

重建歸附不得恢復先前的團隊授權。

```ts
changeEnterpriseAffiliation(current, enterprise, foreignTeams, intent) // → rejects links belonging to another enterprise
affiliationChange(current, patch) // → retained links preserve their generations
```

## Scope

組織歸附、解離、連結與解除連結的決策及提交世代。

## Laws

### IAM-AFF-01

建立或解除歸附時清空連結。只有所屬企業的團隊可以連結。保留中的連結沿用原世代，新增連結使用下一個組織版本。

## Authority

[組織模型](../../../docs/domain/organization.model.md#model)

## Invariants

拒絕時沒有補丁。單一連結異動不推進歸附世代。

## State Transitions

以獨立快照驗證解離、重新歸附、連結、解除及再連結。

## Edge Cases

歷史殘留連結、其他企業、錯誤團隊來源、重複連結及不存在的連結。

## Counterexamples

校準使重新歸附保留舊團隊。

## Known Limitations

以固定版本驗證純判定。雙方權限與並行提交另驗。

## Unresolved Design Decisions

無。

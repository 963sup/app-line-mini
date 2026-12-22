# Issue 父子與阻擋關係

## Purpose

在提交新邊之前拒絕會破壞來源圖的不合法關係。

```ts
permitsIssueRelation(edges, 'a', 'a', true) // → false
permitsIssueRelation(cyclicEdges, from, to, false) // → false when the proposed blocking edge forms a cycle
```

## Scope

同種關係的有效快照。改掛時由交易先排除被替換的邊，重送由寫入端判別。

## Laws

### REPO-GRAPH-01

父子與阻擋都拒絕自連與循環。只有父子關係限制單一父項、每個父項最多 100 個直接子項，以及根到葉最多 8 條邊。

## Authority

[Repository Issue 關係圖](../../../docs/domain/repository.model.md#domain-issue-relation-graph-cases)

## Invariants

改掛保留被移動的子樹。深度計入新父項的祖先、新邊及子樹最深路徑。

## State Transitions

給定同種邊、新來源及目標，判定是否允許加入。交換邊的列舉順序不改變結果。

## Edge Cases

第 100 與 101 個子項，深度 8 與 9，分支、匯合及多重阻擋來源。

## Counterexamples

同一條無環邊作為第二個父項須拒絕，作為額外阻擋來源則允許。

## Known Limitations

純圖規則不驗證端點讀權、交易版本衝突、持久化或外部傳輸。

## Unresolved Design Decisions

本範圍無待決事項。

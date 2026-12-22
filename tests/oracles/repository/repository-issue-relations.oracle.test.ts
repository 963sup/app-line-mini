/*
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
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { permitsIssueRelation } from '../../../src/contexts/collaboration/domain/repository-issue-relation-graph-issue-relations.service.ts'

const id = 'REPO-GRAPH-01'
const edge = (sourceId: string, targetId: string) => ({ sourceId, targetId })
const chain = (prefix: string, length: number) =>
  Array.from({ length }, (_, i) => edge(prefix + i, prefix + (i + 1)))
const children = (count: number) => Array.from({ length: count }, (_, i) => edge('p', 'leaf' + i))
function example(
  name: string,
  edges: Parameters<typeof permitsIssueRelation>[0],
  from: string,
  to: string,
  hierarchy: boolean,
  blocks: boolean,
) {
  return [true, false].flatMap((subIssue) =>
    [false, true].map((reverse) => ({
      name,
      edges: reverse ? [...edges].reverse() : edges,
      from,
      to,
      subIssue,
      reverse,
      expected: subIssue ? hierarchy : blocks,
    })),
  )
}
const histories = [
  ...example('self', [], 'x', 'x', false, false),
  ...example('empty', [], 'x', 'y', true, true),
  ...example('cycle', chain('a', 3), 'a3', 'a0', false, false),
  ...example('another parent', chain('a', 2), 'b', 'a1', false, true),
  ...example('sibling', chain('a', 2), 'a0', 'b', true, true),
  ...example('100th', children(99), 'p', 'next', true, true),
  ...example('101st', children(100), 'p', 'next', false, true),
  ...example('unrelated full parent', children(100), 'q', 'next', true, true),
  ...example(
    'reparent under descendant',
    [edge('c', 'd'), edge('d', 'e'), edge('c', 's')],
    'e',
    'c',
    false,
    false,
  ),
  ...example(
    'subtree at limit',
    [...chain('p', 3), ...chain('c', 4), edge('c0', 's')],
    'p3',
    'c0',
    true,
    true,
  ),
  ...example(
    'subtree too deep',
    [...chain('p', 3), ...chain('c', 5), edge('c0', 's')],
    'p3',
    'c0',
    false,
    true,
  ),
  ...example('ninth level', chain('p', 8), 'p8', 'c', false, true),
  ...example('new root over deep tree', chain('c', 8), 'p', 'c0', false, true),
  ...example(
    'multiple paths',
    [edge('b', 'c'), edge('b', 'd'), edge('c', 'd'), edge('d', 'e')],
    'e',
    'b',
    false,
    false,
  ).filter((s) => !s.subIssue),
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Issue graphs are acyclic and only decomposition has parent, fanout and depth limits.',
    authority: 'Repository Issue graph',
    limits: 'Valid same-kind snapshot without the replaced edge.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-issue-relation-graph-issue-relations.service.ts#permitsIssueRelation',
  ],
  histories,
  label: (s) =>
    [s.name, s.subIssue ? 'sub-issue' : 'blocks', s.reverse ? 'reverse' : 'forward'].join(' '),
  model: (s) => s.expected,
  driver(s, observe) {
    try {
      observe('allowed', permitsIssueRelation(s.edges, s.from, s.to, s.subIssue))
    } catch {
      observe('allowed', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('allowed', id, trace, [{ checkpoint: 'allowed', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'self accepted',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'allowed', value: true }],
    },
  ],
})

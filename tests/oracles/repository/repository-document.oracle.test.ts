/*
# 文件版本與刪除

## Purpose

讓更新與刪除綁定觀察到的版本。

```ts
commitToBranch(state, 'main', oldHead, deletion, metadata) // → no commit with stale branch head
commitToBranch(state, 'main', head, deletion, metadata) // → prior revision remains readable
```

## Scope

同一文件在已授權分支上的連續寫入。

## Laws

### REPO-DOCUMENT-01

分支與指定文件版本都須相符，刪除後舊版內容仍可讀取。

## Authority

Repository 版本與歷史保留規則。

## Invariants

拒絕寫入不改變原快照。

## State Transitions

初次建立後刪除或拒絕。

## Edge Cases

分支已移動或文件已變更。

## Counterexamples

只驗證分支會接受錯誤的文件版本。

## Known Limitations

重送與授權由整合測試驗證。

## Unresolved Design Decisions

無。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  commitToBranch,
  initialVersionState,
} from '../../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts'

const id = 'REPO-DOCUMENT-01'
const histories = [
  { head: 'a', revision: 'a', result: 'ok' },
  { head: 'stale', revision: 'a', result: 'conflict' },
  { head: 'a', revision: 'stale', result: 'conflict' },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Deleting a document preserves retained history and requires matching observations.',
    authority: 'Repository version history',
    limits: 'Authorized data changes only.',
  },
  owns: ['src/contexts/collaboration/domain/repository-version-state.aggregate.ts#commitToBranch'],
  histories,
  label: (h) => h.head + '/' + h.revision,
  model: (h) => [h.result, 'a', h.result === 'ok' ? 0 : 1],
  driver(h, observe) {
    const root = initialVersionState('repo', 'actor', 0)
    if (!root) throw Error('root')
    const first = commitToBranch(
      root,
      'main',
      null,
      { resourceId: 'guide', content: 'first' },
      { authorId: 'actor', id: 'a', message: 'add', at: 1 },
    )
    if (first.status !== 'ok') throw Error('creation')
    const next = commitToBranch(
      first.state,
      'main',
      h.head,
      { resourceId: 'guide', content: null, expectedRevisionId: h.revision },
      { authorId: 'actor', id: 'b', message: 'delete', at: 2 },
    )
    const retained = next.status === 'ok' ? next.state : first.state
    observe('document', [
      next.status,
      retained.commits[0].snapshot[0]?.revisionId,
      retained.commits.at(-1)?.snapshot.length,
    ])
  },
  check: (_, trace, expected) =>
    differs('document', id, trace, [{ checkpoint: 'document', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'accepts stale document',
      law: id,
      history: { enumerated: 2 },
      corrupt: () => [{ checkpoint: 'document', value: ['ok', 'a', 0] }],
    },
  ],
})

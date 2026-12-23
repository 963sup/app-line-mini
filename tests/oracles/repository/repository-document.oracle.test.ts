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

### REPO-DOCUMENT-02

A pristine root admits the first commit only once. Existing branches preserve typed snapshots and unrelated heads.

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
import * as versions from '../../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts'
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
    try {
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
    } catch (error) {
      observe('unexpected exception', String(error))
    }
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

const mainBranch = {
  repositoryId: 'repo',
  rootRepositoryId: 'repo',
  name: 'main',
  headCommitId: null,
  createdBy: 'actor',
  createdAt: 0,
}
const emptyRoot = {
  repositoryId: 'repo',
  defaultBranch: 'main',
  branches: [mainBranch],
  commits: [],
  pulls: [],
}
const firstEntry = {
  kind: 'data',
  resourceId: 'guide',
  sourceRepositoryId: 'repo',
  revisionId: 'a',
  content: '{}',
  format: 'object',
} as const
const firstCommit = {
  id: 'a',
  repositoryId: 'repo',
  rootRepositoryId: 'repo',
  authorId: 'actor',
  committedAt: 1,
  message: 'add',
  parentId: null,
  snapshot: [firstEntry],
}
const created = {
  ...emptyRoot,
  branches: [{ ...mainBranch, headCommitId: 'a' }],
  commits: [firstCommit],
}

oracleProperty<number, unknown>({
  id: 'REPO-DOCUMENT-02',
  law: {
    statement:
      'A pristine root admits the first commit only once. Existing branches preserve typed snapshots and unrelated heads.',
    authority: 'repository-version-state.aggregate public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-version-state.aggregate.ts#initialVersionState',
    'src/contexts/collaboration/domain/repository-version-state.aggregate.ts#pristineInitialBranch',
    'src/contexts/collaboration/domain/repository-version-state.aggregate.ts#isUnbornVersionHistory',
    'src/contexts/collaboration/domain/repository-version-state.aggregate.ts#commitToBranch',
  ],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [
    emptyRoot,
    undefined,
    undefined,
    undefined,
    undefined,
    true,
    ...Array(12).fill(false),
    { status: 'ok', state: created, commitId: 'a' },
    [
      'invalid',
      'invalid',
      'conflict',
      'ok',
      'conflict',
      'forbidden',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
      'conflict',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
      'ok',
      'ok',
    ],
    [
      {
        kind: 'data',
        resourceId: 'guide',
        sourceRepositoryId: 'repo',
        revisionId: 'b',
        content: '{"a":1}',
        format: 'object',
      },
    ],
    [
      {
        kind: 'data',
        resourceId: 'a',
        sourceRepositoryId: 'repo',
        revisionId: 'b',
        content: 'plain',
      },
      firstEntry,
    ],
    [
      { ...mainBranch, headCommitId: 'b' },
      { ...mainBranch, name: 'other', headCommitId: 'a' },
    ],
  ],
  driver(_history, observe) {
    try {
      const api = versions

      const initial = api.initialVersionState
      const unborn = api.isUnbornVersionHistory
      const facts = { id: 'a', authorId: 'actor', at: 1, message: 'add' }
      const guide = { resourceId: 'guide', content: '{}', format: 'object' } as const
      const other = { ...mainBranch, name: 'other', headCommitId: 'a' }
      const write = (
        change: Parameters<typeof api.commitToBranch>[3],
        patch: Partial<Parameters<typeof api.commitToBranch>[0]> = {},
      ) =>
        api.commitToBranch({ ...created, ...patch }, 'main', 'a', change, {
          ...facts,
          id: 'b',
          at: 2,
        })
      const update = write(
        { resourceId: 'guide', content: '{"a":1}' },
        { branches: [...created.branches, other] },
      )
      const append = write({ resourceId: 'a', content: 'plain' })
      const create = (patch: Partial<Parameters<typeof api.commitToBranch>[0]>) =>
        api.commitToBranch({ ...emptyRoot, ...patch }, 'main', null, guide, facts)
      observe('matrix', [
        initial('repo', 'actor', 0),
        initial(' ', 'actor', 0),
        initial('r', ' ', 0),
        initial('r', 'u', -1),
        initial('r', 'u', 1.5),
        unborn(emptyRoot),
        unborn({ ...emptyRoot, branches: [] }),
        ...[
          { defaultBranch: 'x' },
          { branches: [mainBranch, mainBranch] },
          { pulls: [{}] },
          { tags: [{}] },
          { retiredBranches: ['x'] },
          { fork: {} },
          { branches: [other] },
          { branches: [{ ...mainBranch, protected: true }] },
          { repositoryId: 'x' },
          { branches: [{ ...mainBranch, rootRepositoryId: 'x' }] },
          { branches: created.branches },
        ].map((patch) => unborn({ ...emptyRoot, ...patch })),
        create({}),
        [
          write(
            { resourceId: 'fresh', content: 'doc' },
            { branches: [{ ...created.branches[0], repositoryId: 'other' }] },
          ),
          api.commitToBranch(
            { ...created, commits: [firstCommit, { ...firstCommit, id: 'b' }] },
            'main',
            'a',
            { resourceId: 'x', content: 'x' },
            { ...facts, id: 'b' },
          ),
          write({ resourceId: 'missing', expectedRevisionId: 'a', content: 'x' }),
          api.commitToBranch(emptyRoot, 'main', null, null, facts),
          create({ branches: [] }),
          create({ branches: [{ ...mainBranch, protected: true }] }),
          create({ repositoryId: 'x' }),
          create({ defaultBranch: 'x' }),
          write(guide, { commits: [firstCommit, firstCommit] }),
          api.commitToBranch(created, 'main', 'a', guide, facts),
          write(guide, { commits: [] }),
          write(guide, {
            commits: [{ ...firstCommit, snapshot: [{ ...firstEntry, kind: 'file' }] }],
          }),
          write(guide),
          write(null),
          write({ resourceId: 'missing', content: null }),
          write({ ...guide, content: null }),
          write({ resourceId: 'guide', content: 'bad' }),
          write({ resourceId: '', content: 'x' }),
          update,
          append,
        ].map((r) => r.status),
        update.status === 'ok' && update.state.commits[1].snapshot,
        append.status === 'ok' && append.state.commits[1].snapshot,
        update.status === 'ok' && update.state.branches,
      ])
    } catch (error) {
      observe('unexpected exception', String(error))
    }
  },
  check: (_, trace, expected) =>
    differs('matrix', 'REPO-DOCUMENT-02', trace, [{ checkpoint: 'matrix', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'REPO-DOCUMENT-02',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})

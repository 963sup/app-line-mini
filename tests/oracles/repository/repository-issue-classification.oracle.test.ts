/*
# 議題分類版本

## Purpose

標籤與里程碑在同一次授權寫入中取代。

```ts
changeIssue(issue, staleVersion, { action: 'classify', ...fields }) // → rejected
changeIssue(issue, issue.version, { action: 'classify', ...fields }) // → one version increment, assignee and close reason preserved
```

## Scope

單一已解析的議題，工作狀態版次。

## Laws

### REPO-ISSUE-CLASSIFY-01

只有當前版次能接受明確的分類變更。一次變更推進一次版次，保留受派者及結案原因。

### REPO-ISSUE-EDIT-01

Content revisions track actual edits independently of work state and moderator authority.

## Authority

[Repository](../../domain/repository.model.md)

## Invariants

清空分類與未提供欄位有別。不得以分類命令重新開啟議題。

## State Transitions

接受明確的空標籤陣列或空里程碑。過期、未來及無法遞增的版本拒絕。

## Edge Cases

空命令、已結案、整數上限。

## Counterexamples

工作版本為二，請求版本為一時，不得覆寫其他人的分類。

## Known Limitations

分類名稱解析、交易回滾與授權由整合測試驗證。

## Unresolved Design Decisions

無。
*/
import * as issues from '../../../src/contexts/collaboration/domain/repository-issue.aggregate.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { changeIssue } from '../../../src/contexts/collaboration/domain/repository-issue.aggregate.ts'

const id = 'REPO-ISSUE-CLASSIFY-01'
const histories = [
  { version: 2, expected: 2, fields: { labels: [] }, after: 3 },
  { version: 2, expected: 2, fields: { milestone: null }, after: 3 },
  { version: 2, expected: 2, fields: { labels: ['Ops'], milestone: 1 }, after: 3 },
  { version: 2, expected: 1, fields: { labels: [] }, after: null },
  { version: 2, expected: 3, fields: { milestone: 1 }, after: null },
  { version: 2, expected: 2, fields: {}, after: null },
  {
    version: Number.MAX_SAFE_INTEGER,
    expected: Number.MAX_SAFE_INTEGER,
    fields: { milestone: null },
    after: null,
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'A classification change advances the observed work version once and preserves closure and assignment.',
    authority: 'Issue work state',
    limits: 'Resolved target with authorized inputs.',
  },
  owns: ['src/contexts/collaboration/domain/repository-issue.aggregate.ts#changeIssue'],
  histories,
  label: (h) => JSON.stringify(h),
  model: (h) =>
    h.after === null ? null : { version: h.after, assigneeId: 'alice', closeReason: 'completed' },
  driver(h, observe) {
    observe(
      'classification',
      changeIssue(
        { version: h.version, assigneeId: 'alice', closeReason: 'completed' },
        h.expected,
        { action: 'classify', ...h.fields },
      ) ?? null,
    )
  },
  check: (_, trace, expected) =>
    differs('classification', id, trace, [{ checkpoint: 'classification', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'stale assignment accepted',
      law: id,
      history: { enumerated: 3 },
      corrupt: () => [
        {
          checkpoint: 'classification',
          value: { version: 3, assigneeId: 'alice', closeReason: 'completed' },
        },
      ],
    },
  ],
})

oracleProperty<number, unknown>({
  id: 'REPO-ISSUE-EDIT-01',
  law: {
    statement:
      'Content revisions track actual edits independently of work state and moderator authority.',
    authority: 'repository-issue.aggregate public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#issueText',
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#isIssueCloseReason',
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#initialIssueState',
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#changeIssue',
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#changeIssueComment',
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#canReactToIssueComment',
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#issueMetadata',
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#canEditIssueContent',
    'src/contexts/collaboration/domain/repository-issue.aggregate.ts#editIssueContent',
  ],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [
    { assigneeId: null, version: 1, closeReason: null },
    { assigneeId: 'a', version: 2, closeReason: null },
    { assigneeId: null, version: 2, closeReason: 'duplicate' },
    undefined,
    undefined,
    { assigneeId: null, version: 3, closeReason: null },
    [true, true, true, false],
    true,
    false,
    { version: 2, body: 'ok' },
    undefined,
    undefined,
    'Issue 內容長度無效',
    ['Issue 內容長度無效', 'Issue 內容長度無效', 'Issue 內容長度無效', 8192, 0],
    ['forbidden', 'forbidden', 'invalid', 'invalid', 'ok', 'conflict', 'conflict'],
    [
      {
        status: 'ok',
        title: 'X',
        body: '',
        titleChanged: true,
        bodyChanged: false,
        metadataChanged: false,
        metadata: {},
        contentRevision: 2,
      },
      {
        status: 'ok',
        title: 'T',
        body: 'B',
        titleChanged: false,
        bodyChanged: true,
        metadataChanged: false,
        metadata: {},
        contentRevision: 2,
      },
    ],
    [
      [true, 2],
      [true, 2],
      [true, 2],
      [true, 2],
      [true, 2],
      [false, 1],
      [false, 1],
      [false, 1],
    ],
    { workflowStatus: 'Todo', issueType: 'bug', issueFields: [{ field_id: 'f', value: 1 }] },
  ],
  driver(_history, observe) {
    try {
      const api = issues

      const open = { assigneeId: null, version: 1, closeReason: null }
      const closed = { ...open, version: 2, closeReason: 'duplicate' } as const
      const close = { action: 'close', reason: 'duplicate' } as const
      const comment = {
        action: 'edit-comment',
        commentId: 'c',
        body: ' ok ',
        expectedVersion: 1,
      } as const
      const text = (v: unknown, required = true) => {
        try {
          return api.issueText(v, required).length
        } catch (e) {
          return e instanceof Error ? e.message : null
        }
      }
      const field = { field_id: 'f', value: 1 }
      const meta = { workflowStatus: 'Todo', issueType: 'bug', issueFields: [field] } as const
      const edit = (
        patch: Partial<Parameters<typeof api.editIssueContent>[3]>,
        write = true,
        actor = 'a',
        current: Partial<Parameters<typeof api.editIssueContent>[0]> = {},
      ) =>
        api.editIssueContent({ createdBy: 'a', title: 'T', ...current }, actor, write, {
          action: 'edit',
          title: 'T',
          body: '',
          expectedContentRevision: 1,
          ...patch,
        })
      const max = Number.MAX_SAFE_INTEGER
      const details = { ...meta, issueFields: [field] }
      observe('matrix', [
        api.initialIssueState(),
        api.changeIssue(open, 1, { action: 'assign', assigneeId: 'a' }),
        api.changeIssue(open, 1, close),
        api.changeIssue(closed, 2, close),
        api.changeIssue(open, 1, { action: 'reopen' }),
        api.changeIssue(closed, 2, { action: 'reopen' }),
        ['completed', 'duplicate', 'not_planned', 'other'].map(api.isIssueCloseReason),
        api.canReactToIssueComment({}),
        api.canReactToIssueComment({ deleted: true }),
        api.changeIssueComment({ authorId: 'a', version: 1 }, 'a', comment),
        api.changeIssueComment({ authorId: 'a', version: 1 }, 'b', comment, true),
        api.changeIssueComment({ authorId: 'a', version: 1 }, 'b', {
          ...comment,
          action: 'moderate-comment',
        }),
        (() => {
          try {
            return api.changeIssueComment({ authorId: 'a', version: 1 }, 'a', {
              ...comment,
              body: ' ',
            })
          } catch (e) {
            return e instanceof Error ? e.message : null
          }
        })(),
        [text(null), text(' '), text('a'.repeat(8193)), text('a'.repeat(8192)), text(' ', false)],
        [
          edit({}, false, 'b'),
          edit(details, false),
          edit({ title: ' ' }),
          edit({ title: 'x'.repeat(513) }),
          edit({ title: 'x'.repeat(512) }),
          edit({ expectedContentRevision: 0 }),
          edit({ expectedContentRevision: max, title: 'x' }, true, 'b', { contentRevision: max }),
        ].map((r) => r.status),
        [edit({ title: ' X ' }, false), edit({ body: ' B ' }, true, 'b')],
        [
          edit({ workflowStatus: 'Todo' }),
          edit({ issueType: 'bug' }),
          edit({ issueFields: [field] }),
          edit({ issueFields: [{ ...field, value: 2 }] }, true, 'a', details),
          edit({ issueFields: [{ ...field, field_id: 'g' }] }, true, 'a', details),
          edit(details, true, 'a', details),
          edit({ issueFields: [] }),
          edit({}, true, 'a', { ...details, body: '' }),
        ].map((r) => (r.status === 'ok' ? [r.metadataChanged, r.contentRevision] : null)),
        api.issueMetadata(details),
      ])
    } catch (error) {
      observe('unexpected exception', String(error))
    }
  },
  check: (_, trace, expected) =>
    differs('matrix', 'REPO-ISSUE-EDIT-01', trace, [{ checkpoint: 'matrix', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'REPO-ISSUE-EDIT-01',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})

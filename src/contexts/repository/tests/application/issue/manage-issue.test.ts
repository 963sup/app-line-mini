import {
  acceptIssueChange,
  canChangeIssue,
  planIssueChange,
} from '../../../domain/issue/work-state.ts'
import { changeIssueRelation } from '../../../application/commands/issue-relation-graph/manage-issue-relations.ts'
import test from 'node:test'
import { parse, safeParse } from 'valibot'
import { contract as updateIssue } from '../../../contracts/operations/issue/update-issue.contract.ts'
import { retainCommentHistory } from '../../../domain/repository/comment-history.ts'
import {
  changeIssue,
  changeIssueComment,
  editIssueContent,
  initialIssueState,
} from '../../../domain/issue/issue.ts'
import assert from 'node:assert/strict'
import { manageIssue } from '../../../application/commands/issue/manage-issue.ts'
import { parseManageIssueInput } from '../../../contracts/operations/issue/manage-issue.input.ts'
import type { ManageIssue } from '../../../application/ports/out/issue/manage-issue.ts'

void test('開立 Issue 與管理資格分開判斷，具管理資格仍不能指派不合格的對象', async () => {
  const store: ManageIssue = {
    create() {
      return Promise.try(() => {
        return {
          id: 'issue',
          repositoryId: 'repo',
          number: 1,
          title: 'Issue',
          assigneeId: null,
          closeReason: null,
          version: 1,
        }
      })
    },
    comment() {
      return Promise.try(() => {
        assert.fail('未預期的留言')
      })
    },
    reactToComment() {
      return Promise.try(() => {
        assert.fail('未預期的留言反應')
      })
    },
    reviseComment() {
      return Promise.try(() => {
        assert.fail('未預期的留言修訂')
      })
    },
    change() {
      return Promise.try(() => {
        assert.fail('拒絕的命令不得寫入')
      })
    },
  }
  const member = { canManage: false, canModerate: false, canAssignTo: () => false }
  assert.equal(
    (await manageIssue({ action: 'create', title: 'Issue', requestId: 'r' }, member, store)).status,
    'ok',
  )
  assert.equal(
    (
      await manageIssue(
        { action: 'close', id: 'issue', expectedVersion: 1, reason: 'completed' },
        member,
        store,
      )
    ).status,
    'forbidden',
  )
  assert.equal(
    (
      await manageIssue(
        { action: 'assign', id: 'issue', expectedVersion: 1, assigneeId: 'outsider' },
        { ...member, canManage: true },
        store,
      )
    ).status,
    'invalid',
  )
  assert.throws(() =>
    parseManageIssueInput(
      { state: 'closed', expectedVersion: 0 },
      { ownerId: 'owner', repositoryId: 'repo', issueNumber: '1' },
    ),
  )
})

void test('改派取代原受指派人，結案和重開保留指派並分別設定與清除結案原因', () => {
  const initial = initialIssueState()
  const first = changeIssue(initial, initial.version, { action: 'assign', assigneeId: 'a' })
  assert.ok(first)
  const reassigned = changeIssue(first, first.version, { action: 'assign', assigneeId: 'b' })
  assert.ok(reassigned)
  assert.equal(reassigned.assigneeId, 'b')
  for (const reason of ['completed', 'not_planned', 'duplicate'] as const) {
    const close = { action: 'close', reason } as const
    assert.equal(changeIssue(reassigned, first.version, close), undefined)
    const closed = changeIssue(reassigned, reassigned.version, close)
    assert.ok(closed)
    assert.equal(closed.assigneeId, 'b')
    assert.equal(closed.closeReason, reason)
    assert.equal(changeIssue(closed, closed.version, close), undefined)
    const reopened = changeIssue(closed, closed.version, { action: 'reopen' })
    assert.ok(reopened)
    assert.equal(reopened.assigneeId, 'b')
    assert.equal(reopened.closeReason, null)
    assert.equal(changeIssue(reopened, reopened.version, { action: 'reopen' }), undefined)
  }
})

/** Preserve actual recent versions, and never keep prior plaintext after either kind of deletion. */
void test('留言歷史保留最近二十版，管理者不可冒充作者', () => {
  let history: ReturnType<typeof retainCommentHistory> = []
  for (let version = 5; version <= 30; version++) {
    history = retainCommentHistory(
      history,
      { version, body: 'v' + version },
      'author',
      version,
      false,
    )
  }
  assert.deepEqual(
    history.map((row) => row.version),
    Array.from({ length: 20 }, (_, i) => i + 11),
  )
  assert.deepEqual(
    retainCommentHistory(history, { version: 31, body: 'current' }, 'moderator', 32, true),
    [],
  )
  const current = { version: 31, authorId: 'author' }
  assert.equal(
    changeIssueComment(
      current,
      'moderator',
      { action: 'edit-comment', commentId: 'c', expectedVersion: 31, body: 'changed' },
      true,
    ),
    undefined,
  )
  assert.equal(
    changeIssueComment(current, 'other', {
      action: 'moderate-comment',
      commentId: 'c',
      expectedVersion: 31,
    }),
    undefined,
  )
  assert.deepEqual(
    changeIssueComment(
      current,
      'moderator',
      { action: 'moderate-comment', commentId: 'c', expectedVersion: 31 },
      true,
    ),
    {
      body: '',
      version: 32,
      deleted: true,
      deletedBy: 'moderator',
      moderated: true,
    },
  )
})

void test('Issue content revision and lifecycle are independent, and mixed intents are rejected', () => {
  const current = { title: 'A', body: 'Body', createdBy: 'author', version: 8 }
  const command = { action: 'edit', title: 'B', body: '', expectedContentRevision: 1 } as const
  assert.equal(editIssueContent(current, 'reader', false, command).status, 'forbidden')
  assert.equal(editIssueContent(current, 'author', false, command).status, 'ok')
  assert.equal(editIssueContent(current, 'writer', true, command).status, 'ok')
  assert.equal(
    editIssueContent({ ...current, contentRevision: 2 }, 'author', false, command).status,
    'conflict',
  )
  const resource = { ownerId: 'o', repositoryId: 'r', issueNumber: '1' }
  const body = { title: 'B', body: '', expectedContentRevision: 1 }
  assert.equal(parseManageIssueInput(body, resource).action, 'edit')
  assert.throws(() => parseManageIssueInput({ ...body, state: 'closed' }, resource))
  assert.throws(() => parseManageIssueInput({ ...body, expectedVersion: 8 }, resource))
})

void test('Issue 路徑只接受三個結案原因，工作版本不得由字串推斷', () => {
  const target = { ownerId: 'owner', repositoryId: 'repo', issueNumber: '1' }
  const close = { state: 'closed', expectedVersion: 1 }
  for (const reason of ['completed', 'not_planned', 'duplicate']) {
    assert.deepEqual(parseManageIssueInput({ ...close, state_reason: reason }, target), {
      ownerId: 'owner',
      repositoryId: 'repo',
      issueNumber: 1,
      action: 'close',
      expectedVersion: 1,
      reason,
    })
  }
  assert.deepEqual(
    parseManageIssueInput(close, target),
    parseManageIssueInput({ ...close, state_reason: 'completed' }, target),
  )
  for (const reason of ['done', 'closed', '', false, 1])
    assert.throws(() => parseManageIssueInput({ ...close, state_reason: reason }, target))
  for (const expectedVersion of ['1', 0, -1, 1.2, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => parseManageIssueInput({ ...close, expectedVersion }, target))
})

void test('Issue 更新輸出只公開契約欄位，內部協作版次不隨結案回傳', () => {
  const issue = {
    id: 'i',
    repositoryId: 'r',
    number: 1,
    title: 'Title',
    assigneeId: null,
    version: 2,
  }
  for (const closeReason of [null, 'completed', 'duplicate', 'not_planned']) {
    const result = parse(updateIssue.output, {
      status: 'ok',
      issue: { ...issue, closeReason, collaborationRevision: 7 },
    })
    assert.deepEqual(result, { status: 'ok', issue: { ...issue, closeReason } })
  }
  assert.equal(
    safeParse(updateIssue.output, {
      status: 'ok',
      issue: { ...issue, closeReason: 'closed' },
    }).success,
    false,
  )
})

void test('更換父項重驗三方來源，錯誤歸屬與撤權都不得寫入', async () => {
  const intent = {
    subject: 'u',
    repositoryId: 'a',
    newParent: { repositoryId: 'c', ownerId: 'o', number: 1 },
    sourceId: 'item',
    targetRepositoryId: 'b',
    targetNumber: 1,
    action: 'reparent',
    kind: 'sub-issue',
  } as const
  let writes = 0
  const run = (parent: string, allowed: boolean) =>
    changeIssueRelation(
      'u',
      intent,
      (_actor, id) =>
        Promise.resolve({
          ownerId: id === 'c' ? parent : 'o',
          triageRole: id !== 'c' || allowed,
          ownerVersion: null,
        }),
      () => () => {
        writes++
        return Promise.resolve(true)
      },
    )
  assert.equal((await run('foreign', true)).status, 'not-found')
  assert.equal((await run('o', false)).status, 'forbidden')
  assert.equal(writes, 0)
  assert.equal((await run('o', true)).status, 'ok')
  assert.equal(writes, 1)
})

const issueTarget = { repositoryId: 'r', issueId: 'i', actorId: 'manager', expectedNumber: 2 }
const currentIssue = {
  ...initialIssueState(),
  repositoryId: 'r',
  number: 2,
  createdBy: 'creator',
  assigneeId: 'old',
  collaborationRevision: 7,
  updatedAt: 80,
}
const issueEventKey = (parts: ReadonlyArray<string>) => JSON.stringify(parts)

void test('Issue 交易重查分流資格，拒絕封存、跨庫同號、移動、競爭和協作版次溢位', () => {
  assert.equal(canChangeIssue(undefined), false)
  assert.equal(canChangeIssue({ archived: true }), false)
  assert.equal(canChangeIssue({ archived: false }), true)
  const close = { action: 'close', reason: 'duplicate' } as const
  assert.equal(
    planIssueChange({ ...currentIssue, repositoryId: 'other' }, issueTarget, 1, close),
    undefined,
  )
  assert.equal(planIssueChange({ ...currentIssue, number: 3 }, issueTarget, 1, close), undefined)
  assert.equal(planIssueChange(currentIssue, issueTarget, 0, close), undefined)
  const exhausted = { ...currentIssue, collaborationRevision: Number.MAX_SAFE_INTEGER }
  assert.equal(planIssueChange(exhausted, issueTarget, 1, close), undefined)
  assert.equal(
    planIssueChange(exhausted, issueTarget, 1, { action: 'assign', assigneeId: 'new' }),
    undefined,
  )
  const unassign = planIssueChange(exhausted, issueTarget, 1, {
    action: 'assign',
    assigneeId: null,
  })
  assert.ok(unassign)
  const result = acceptIssueChange(unassign, undefined, 100, 101, issueEventKey)
  assert.ok(result)
  assert.deepEqual(result.patch, {
    assigneeId: null,
    version: 2,
    closeReason: null,
    updatedAt: 100,
  })
  assert.deepEqual(result.timeline, { type: 'issue.unassigned', recipientId: 'old' })
  assert.equal(result.published, undefined)
})

void test('改派重驗帳戶與來源讀權，保留穩定事件識別和取消舊指派紀錄', () => {
  const assign = planIssueChange(currentIssue, issueTarget, 1, {
    action: 'assign',
    assigneeId: 'new',
  })
  assert.ok(assign)
  const candidate = { id: 'new', exists: true, readable: true }
  for (const facts of [
    undefined,
    { ...candidate, id: 'other' },
    { ...candidate, exists: false },
    { ...candidate, readable: false },
  ]) {
    assert.equal(acceptIssueChange(assign, facts, 50, 55, issueEventKey), undefined)
  }
  const result = acceptIssueChange(assign, candidate, 50, 55, issueEventKey)
  assert.ok(result)
  assert.deepEqual(result.patch, {
    assigneeId: 'new',
    closeReason: null,
    version: 2,
    updatedAt: 80,
    collaborationRevision: 8,
  })
  assert.deepEqual(result.published, {
    type: 'issue.assigned',
    id: '["i","2","new"]',
    actorId: 'manager',
    repositoryId: 'r',
    issueId: 'i',
    version: 2,
    recipientId: 'new',
    occurredAt: 55,
    collaborationRevision: 8,
  })
  assert.deepEqual(result.timeline, { type: 'issue.unassigned', recipientId: 'old' })
  const same = planIssueChange(currentIssue, issueTarget, 1, {
    action: 'assign',
    assigneeId: 'old',
  })
  assert.ok(same)
  assert.equal(acceptIssueChange(same, undefined, 100, 101, issueEventKey), undefined)
  const unchanged = acceptIssueChange(same, { ...candidate, id: 'old' }, 100, 101, issueEventKey)
  assert.ok(unchanged)
  assert.equal(unchanged.patch.version, 2)
  assert.equal(unchanged.published, undefined)
  assert.equal(unchanged.timeline, undefined)
  assert.equal(unchanged.patch.collaborationRevision, undefined)
})

void test('結案事件使用工作版次，重開事件使用協作版次以及未倒退的更新時間', () => {
  const close = planIssueChange(currentIssue, issueTarget, 1, {
    action: 'close',
    reason: 'not_planned',
  })
  assert.ok(close)
  const closed = acceptIssueChange(close, undefined, 90, 100, issueEventKey)
  assert.ok(closed)
  const common = {
    actorId: 'manager',
    repositoryId: 'r',
    number: 2,
    participantIds: ['creator', 'old'],
  }
  assert.deepEqual(closed.published, {
    ...common,
    type: 'issue.closed',
    issueId: 'i',
    id: '["i","2"]',
    version: 2,
    occurredAt: 100,
    reason: 'not_planned',
    collaborationRevision: 8,
  })
  assert.equal(closed.timeline, undefined)
  const reopen = planIssueChange({ ...currentIssue, ...closed.patch }, issueTarget, 2, {
    action: 'reopen',
  })
  assert.ok(reopen)
  const opened = acceptIssueChange(reopen, undefined, 70, 101, issueEventKey)
  assert.ok(opened)
  assert.deepEqual(opened.published, {
    ...common,
    type: 'issue.reopened',
    resourceKind: 'issue',
    resourceId: 'i',
    id: 'issue.i.collaboration.9',
    occurredAt: 90,
    mentionedUserIds: [],
    collaborationRevision: 9,
  })
  assert.deepEqual(opened.timeline, { type: 'issue.reopened' })
  assert.equal(opened.patch.closeReason, null)
  assert.equal(opened.patch.version, 3)
})

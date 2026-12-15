import test from 'node:test'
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

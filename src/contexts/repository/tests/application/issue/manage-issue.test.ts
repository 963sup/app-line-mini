import test from 'node:test'
import { retainCommentHistory } from '../../../domain/repository/comment-history.ts'
import { changeIssueComment, editIssueContent } from '../../../domain/issue/issue.ts'
import assert from 'node:assert/strict'
import { manageIssue } from '../../../application/commands/issue/manage-issue.ts'
import { parseManageIssueInput } from '../../../contracts/operations/issue/manage-issue.input.ts'
import type { ManageIssue } from '../../../application/ports/out/issue/manage-issue.ts'

test('成員可開 Issue，只有有效 Owner 可變更狀態及指派有來源資格的人', async () => {
  const store: ManageIssue = {
    async create() {
      return {
        id: 'issue',
        repositoryId: 'repo',
        number: 1,
        title: 'Issue',
        assigneeId: null,
        closeReason: null,
        version: 1,
      }
    },
    async comment() {
      assert.fail('未預期的留言')
    },
    async reactToComment() {
      assert.fail('未預期的留言反應')
    },
    async reviseComment() {
      assert.fail('未預期的留言修訂')
    },
    async change() {
      assert.fail('拒絕的命令不得寫入')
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

/** Preserve actual recent versions, and never keep prior plaintext after either kind of deletion. */
test('留言歷史保留最近二十版，管理者不可冒充作者', () => {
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

test('Issue content revision and lifecycle are independent, and mixed intents are rejected', () => {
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

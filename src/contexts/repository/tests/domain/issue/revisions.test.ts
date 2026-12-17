import assert from 'node:assert/strict'
import test from 'node:test'
import { changeIssue, editIssueContent, initialIssueState } from '../../../domain/issue/issue.ts'
import { changeDiscussion, initialDiscussionState } from '../../../domain/discussion/discussion.ts'

void test('Issue 工作狀態、內容與討論分別拒絕無法表示的下一版', () => {
  const version = Number.MAX_SAFE_INTEGER
  const issue = { ...initialIssueState(), version }
  assert.equal(changeIssue(issue, version, { action: 'close', reason: 'completed' }), undefined)
  const discussion = { ...initialDiscussionState('open'), version }
  assert.equal(changeDiscussion(discussion, { action: 'close', version }), undefined)
  const current = { title: 'subject', body: 'body', createdBy: 'a', contentRevision: version }
  const edit = {
    action: 'edit',
    expectedContentRevision: version,
    title: 'subject',
    body: 'body',
  } as const
  assert.equal(editIssueContent(current, 'a', false, edit).status, 'ok')
  assert.equal(editIssueContent(current, 'a', false, { ...edit, body: 'next' }).status, 'conflict')
  assert.equal(editIssueContent(current, 'a', false, { ...edit, title: 'next' }).status, 'conflict')
})

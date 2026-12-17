import { listIssueParticipants } from '../../../../relationship/domain/relationship/collaboration.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import type { Issue } from '../../../domain/issue/read-model.ts'
import { selectIssueView } from '../../../domain/issue/select-issue-view.ts'
import type { IssueView } from '../../../domain/issue/select-issue-view.ts'

void test('五個視圖依目前指派、作者、累積提及或活動時間選取，計數先於狀態篩選', () => {
  const now = 10 * 86400000
  const base: Issue = {
    id: '1',
    repositoryId: 'a',
    number: 1,
    title: 'Review',
    version: 1,
    closeReason: null,
    assigneeId: 'me',
    createdBy: 'other',
    updatedAt: now - 7 * 86400000,
  }
  const rows: Array<Issue> = [
    base,
    {
      ...base,
      id: '2',
      number: 2,
      closeReason: 'completed',
      assigneeId: null,
      createdBy: 'me',
      mentionedUserIds: ['me'],
      updatedAt: now,
    },
    { ...base, id: '4', number: 4, assigneeId: null, updatedAt: base.updatedAt! - 1 },
    { ...base, id: '3', number: 3, assigneeId: null, updatedAt: undefined },
  ]
  const view = (inputView: IssueView, closed = false, term = '') =>
    selectIssueView(rows, 'me', { view: inputView, closed, term }, now)
  const numbers = (inputView: IssueView, closed = false) =>
    selectIssueView(rows, 'me', { view: inputView, closed, term: '' }, now).issues.map(
      (i) => i.number,
    )
  assert.deepEqual(numbers('all'), [1, 3, 4])
  assert.deepEqual(numbers('assigned'), [1])
  assert.deepEqual(numbers('created', true), [2])
  assert.deepEqual(numbers('mentioned', true), [2])
  assert.deepEqual(numbers('recent'), [2, 1])
  assert.equal(view('all', false, 'REVIEW').closedCount, 1)
  assert.equal(view('all', true, '#2').openCount, 0)
})

void test('Issue 參與者合併作者、目前指派及留言作者', () => {
  assert.deepEqual(
    listIssueParticipants({
      createdBy: 'a',
      assigneeId: 'b',
      comments: [
        { id: '1', body: '', authorId: 'a' },
        { id: '2', body: '', authorId: 'c' },
      ],
    }),
    ['a', 'b', 'c'],
  )
})

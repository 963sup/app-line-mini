import { releaseIssueAssignments } from '../../../domain/issue/work-state.ts'
import {
  issueCommentAccess,
  issueCreatedEvent,
  issueCreationAccess,
  issueCreationIdentity,
  planIssueComment,
  planIssueCreation,
} from '../../../domain/issue/publication.ts'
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

const target = { repositoryId: 'r', actorId: 'actor', id: 'i', archived: false }
const original = {
  repositoryId: 'r',
  number: 5,
  title: 'Original',
  createdBy: 'creator',
  createdAt: 24,
  assigneeId: 'reader',
  mentionedUserIds: ['first'],
}

void test('Issue 建立意圖固定原有元組順序與來源資格，封存只容許相符收據', () => {
  const sourceBlock = { branch: 'main', commitId: 'c', documentId: 'doc', blockId: 'b' }
  assert.equal(issueCreationAccess({ sourceBlock }), 'write')
  assert.equal(issueCreationAccess({ sourceDiscussionId: 'd' }), 'read')
  assert.deepEqual(issueCreationIdentity('T', {}), ['T', '', ''])
  assert.deepEqual(issueCreationIdentity('T', { body: 'B', sourceBlock }), [
    'T',
    'B',
    '',
    'main',
    'c',
    'doc',
    'b',
  ])
  assert.deepEqual(issueCreationIdentity('T', { sourceDiscussionId: 'd' }), ['T', '', 'd'])
  const archived = { ...target, archived: true }
  assert.equal(planIssueCreation(undefined, archived, 'Original', {}, 'hash'), undefined)
  assert.equal(planIssueCreation(original, archived, 'Original', { body: '' }, 'hash'), undefined)
  assert.equal(
    planIssueCreation({ ...original, sourceBlock }, archived, 'Original', { sourceBlock }, 'hash'),
    undefined,
  )
  assert.equal(
    planIssueCreation({ ...original, repositoryId: 'other' }, target, 'Original', {}, 'hash'),
    undefined,
  )
  const replay = planIssueCreation(original, archived, 'Original', {}, 'hash')
  assert.ok(replay?.kind === 'replay')
  assert.equal(replay.eventId, undefined)
  assert.deepEqual(replay.result().mentionedUserIds, ['first'])
  const create = planIssueCreation(undefined, target, 'Original', {}, 'hash')
  assert.ok(create?.kind === 'create')
  const { issue, event } = create.prepare(5, 24, ['first'])
  assert.equal(issue.createIntentHash, 'hash')
  assert.equal(issue.version, 1)
  assert.equal(event.id, 'issue.i.collaboration.1')
  assert.deepEqual(event.mentionedUserIds, ['first'])
})

void test('Issue 修訂後重送建立即使缺少首版事件也不洩漏後來的提及者', () => {
  for (const revision of [{ contentRevision: 2 }, { collaborationRevision: 2 }]) {
    const edited = {
      ...original,
      ...revision,
      createIntentHash: 'hash',
      title: 'renamed',
      mentionedUserIds: ['new'],
    }
    assert.equal(planIssueCreation(edited, target, 'Original', {}, 'other'), undefined)
    const plan = planIssueCreation(edited, target, 'Original', {}, 'hash')
    assert.ok(plan?.kind === 'replay')
    assert.equal(plan.eventId, 'issue.i.collaboration.1')
    const event = issueCreatedEvent('r', 'i', 5, 'creator', 24, ['then'])
    assert.equal(plan.result().mentionedUserIds, undefined)
    assert.equal(plan.result({ ...event, repositoryId: 'other' }).mentionedUserIds, undefined)
    assert.equal(plan.result({ ...event, resourceId: 'other' }).mentionedUserIds, undefined)
    assert.equal(plan.result({ ...event, type: 'issue.commented' }).mentionedUserIds, undefined)
    assert.deepEqual(plan.result(event).mentionedUserIds, ['then'])
    assert.equal(plan.result(event).title, 'Original')
    assert.equal(plan.result(event).updatedAt, 24)
  }
})

void test('留言收據先於協作版次上限，已刪除或內容不符不得重送', () => {
  const max = { ...original, collaborationRevision: Number.MAX_SAFE_INTEGER }
  assert.equal(planIssueComment(max, 'i', 'actor', 'message', 'hash'), undefined)
  assert.equal(
    planIssueComment(max, 'i', 'actor', 'message', 'hash', { createBodyHash: 'hash' })?.kind,
    'replay',
  )
  assert.equal(
    planIssueComment(original, 'i', 'actor', 'message', 'hash', {
      createBodyHash: 'hash',
      deleted: true,
    }),
    undefined,
  )
  assert.equal(
    planIssueComment(original, 'i', 'actor', 'message', 'hash', { createBodyHash: 'other' }),
    undefined,
  )
  const plan = planIssueComment(
    { ...original, updatedAt: 90, collaborationRevision: 5 },
    'i',
    'actor',
    'message',
    'hash',
  )
  assert.ok(plan?.kind === 'create')
  const { comment, event, activity } = plan.prepare(75, ['second'])
  assert.equal(comment.createBodyHash, 'hash')
  assert.equal(comment.collaborationRevision, 6)
  assert.equal(activity.updatedAt, 90)
  assert.deepEqual(activity.mentionedUserIds, ['first', 'second'])
  assert.deepEqual(event.mentionedUserIds, ['second'])
  assert.deepEqual(event.participantIds, ['creator', 'reader'])
  assert.equal(event.occurredAt, 75)
  assert.equal(event.id, 'issue.i.collaboration.6')
  assert.equal(
    issueCommentAccess({ action: 'moderate-comment', commentId: 'c', expectedVersion: 1 }),
    'write',
  )
  assert.equal(
    issueCommentAccess({ action: 'delete-comment', commentId: 'c', expectedVersion: 1 }),
    'read',
  )
})

void test('移除帳戶時任何工項無法推進版本即拒絕整批解除指派', () => {
  assert.deepEqual(releaseIssueAssignments([]), [])
  assert.deepEqual(releaseIssueAssignments([1, 9]), [
    { assigneeId: null, version: 2 },
    { assigneeId: null, version: 10 },
  ])
  assert.equal(releaseIssueAssignments([1, Number.MAX_SAFE_INTEGER]), undefined)
})

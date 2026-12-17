import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { contract as manageContract } from '../../../contracts/operations/discussion/manage-discussions.contract.ts'
import { discussionAnnouncementReadForActor } from '../../../../../bootstrap/operations/account/read-receipt/discussion-announcement-read.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { firestoreRepositoryContentPage } from '../../../../../bootstrap/dependencies/repository/firestore/resource-page.server.ts'
import {
  firestoreDiscussions,
  readPublishedDiscussionAnnouncement,
} from '../../../../../bootstrap/dependencies/repository/firestore/discussions.server.ts'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreClassifications } from '../../../../../bootstrap/dependencies/repository/firestore/classifications.server.ts'
import { manageDiscussions } from '../../../application/commands/discussion/manage-discussions.ts'

void test('討論分類、回答歸屬、留言與狀態有各自約束', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  const scope = { repositoryId: 'r', ownerId: 'organization:a', subject: 'u', ownerVersion: 1 }
  await Promise.all([
    account.set({ version: 1, members: ['u', 'm'], directOwners: ['u'] }),
    db
      .doc('repositories/r')
      .set({ ownerId: 'organization:a', name: 'r', nameKey: 'r', archived: false }),
  ])
  await Promise.all([
    db.doc('users/m').set({ displayName: 'Member' }),
    db.doc('users/u').set({ displayName: 'Owner' }),
    db.doc('users/outsider').set({ displayName: 'Outside' }),
    db.doc('repositories/other').set({ ownerId: 'm', name: 'o', nameKey: 'o', archived: false }),
    db
      .doc('issues/issue')
      .set({ repositoryId: 'r', number: 1, title: 'Same number, different resource' }),
  ])
  const admin = firestoreDiscussions(db, scope).submit
  const { submit: member, reader: read } = firestoreDiscussions(db, { ...scope, subject: 'm' })
  const other = firestoreDiscussions(db, {
    repositoryId: 'other',
    ownerId: 'm',
    subject: 'm',
    ownerVersion: null,
  }).submit
  const category = {
    action: 'create-category' as const,
    id: 'cat',
    name: 'Q',
    format: 'question' as const,
  }
  assert.equal((await manageDiscussions(false, category, member)).status, 'forbidden')
  assert.ok(await admin(category))
  assert.ok(await admin({ ...category, id: 'open', name: 'Open', format: 'open' }))
  const start = {
    action: 'start' as const,
    id: 'd',
    categoryId: 'cat',
    title: 'question',
    body: 'body @{u} @{outsider} @{missing}',
  }
  assert.equal(await other(start), false)
  assert.ok(await member(start))
  assert.ok(await member(start))
  assert.ok(await member({ ...start, id: 'd2', categoryId: 'open' }))
  assert.deepEqual((await read.detail(1))?.mentionedUserIds, ['u'])
  assert.deepEqual(
    (await read.list()).map((d) => d.number),
    [2, 1],
  )
  const labels = firestoreClassifications(db, scope)
  assert.ok(
    await labels.saveLabel({
      action: 'create',
      id: 'label',
      name: 'Question',
      color: '123abc',
      description: '',
      version: 0,
    }),
  )
  assert.ok(
    await labels.saveLabel({
      action: 'assign',
      id: 'label',
      target: { kind: 'discussion', id: 'd' },
    }),
  )
  const conversion = { action: 'create-issue' as const, discussionId: 'd', id: 'request' }
  assert.equal((await manageDiscussions(false, conversion, member)).status, 'forbidden')
  assert.deepEqual(await Promise.all([admin(conversion), admin(conversion)]), [true, true])
  const linked = await db.collection('issues').where('sourceDiscussionId', '==', 'd').get()
  assert.equal(linked.size, 1)
  const issueTarget = { kind: 'issue' as const, id: linked.docs[0].id }
  assert.ok((await labels.listLabels(issueTarget))[0].assigned)
  assert.ok(await labels.saveLabel({ action: 'unassign', id: 'label', target: issueTarget }))
  assert.ok(await admin(conversion))
  assert.equal((await labels.listLabels(issueTarget))[0].assigned, false)
  assert.equal(linked.docs[0].get('body'), start.body)
  assert.deepEqual((await read.detail(1))?.issueNumbers, [linked.docs[0].get('number')])
  const comment = {
    action: 'comment' as const,
    id: 'c',
    discussionId: 'd',
    body: 'answer @{m} @{outsider} @{missing} @{m}',
  }
  assert.ok(await member(comment))
  assert.ok(await member(comment))
  assert.ok(await member({ ...comment, id: 'c2', discussionId: 'd2' }))
  const add = {
    action: 'add-reaction' as const,
    discussionId: 'd',
    commentId: 'c',
    reaction: '+1' as const,
  }
  const removeReaction = { ...add, action: 'remove-reaction' as const }
  assert.deepEqual(await Promise.all([member(add), member(add), admin(add)]), [true, true, true])
  const root = () => read.detail(1).then((d) => d?.comments.find((c) => c.id === 'c'))
  assert.deepEqual((await root())?.reactions, [{ kind: '+1', count: 2, viewerHasReacted: true }])
  assert.deepEqual((await root())?.mentionedUserIds, ['m'])
  assert.equal(await other(add), false)
  assert.equal(await member({ ...add, discussionId: 'd2' }), false)
  assert.ok(await member(removeReaction))
  assert.ok(await member(removeReaction))
  assert.deepEqual((await root())?.reactions, [{ kind: '+1', count: 1, viewerHasReacted: false }])
  const reply = { ...comment, id: 'reply', parentId: 'c' }
  assert.ok(await member(reply))
  assert.ok(await member(reply))
  assert.equal(await member({ ...reply, parentId: 'c2' }), false)
  assert.equal(await member({ ...reply, id: 'nested', parentId: 'reply' }), false)
  assert.equal(await member({ ...reply, id: 'cross', discussionId: 'd2' }), false)
  // 重送保留原始作者、時間及父留言，不以目前操作者覆蓋。
  const detail = await read.detail(1)
  const savedComment = detail?.comments.find((row) => row.id === 'c')
  const savedReply = detail?.comments.find((row) => row.id === 'reply')
  assert.equal(savedReply?.parentId, 'c')
  assert.equal(savedComment?.authorId, 'm')
  assert.equal(savedReply.authorId, 'm')
  assert.equal(typeof savedComment.createdAt, 'number')
  assert.equal(typeof savedReply.createdAt, 'number')
  assert.ok(await member(reply))
  assert.deepEqual(
    (await read.detail(1))?.comments.find((row) => row.id === 'reply'),
    savedReply,
  )
  const answer = { action: 'answer' as const, discussionId: 'd', version: 1, commentId: 'c' }
  assert.equal(await admin({ ...answer, commentId: 'c2' }), false)
  assert.equal(await admin({ ...answer, commentId: 'c2', discussionId: 'd2' }), false)
  assert.deepEqual(
    (await Promise.all([admin(answer), admin(answer)])).sort((left, right) =>
      left < right ? -1 : left > right ? 1 : 0,
    ),
    [false, true],
  )
  assert.equal((await read.detail(1))?.answerId, 'c')
  const edit = {
    action: 'edit-comment' as const,
    discussionId: 'd',
    commentId: 'c',
    expectedVersion: 1,
    body: 'Edited',
  }
  const remove = {
    action: 'delete-comment' as const,
    discussionId: 'd',
    commentId: 'c',
    expectedVersion: 1,
  }
  assert.equal(await member(edit), false)
  assert.equal(await member(remove), false)
  assert.equal(await admin({ ...remove, action: 'moderate-comment' }), false)
  assert.equal(
    await member({ ...remove, action: 'moderate-comment', discussionId: 'd2', commentId: 'c2' }),
    false,
  )
  assert.ok(
    await admin({ ...remove, action: 'moderate-comment', discussionId: 'd2', commentId: 'c2' }),
  )
  const moderated = (await read.detail(2))?.comments.find((row) => row.id === 'c2')
  assert.equal(moderated?.moderated, true)
  assert.equal(moderated.deletedBy, 'u')
  assert.equal(moderated.body, '')
  assert.deepEqual(moderated.history, [])
  assert.equal(await admin({ ...edit, commentId: 'reply' }), false)
  const editReply = { ...edit, commentId: 'reply' }
  assert.deepEqual(
    (await Promise.all([member(editReply), member({ ...editReply, body: 'Competing' })])).sort(
      (left, right) => (left < right ? -1 : left > right ? 1 : 0),
    ),
    [false, true],
  )
  const revised = (await read.detail(1))?.comments.find((row) => row.id === 'reply')
  assert.equal(revised?.version, 2)
  assert.equal(revised.createdAt, savedReply.createdAt)
  assert.equal(revised.parentId, 'c')
  assert.deepEqual(revised.mentionedUserIds, [])
  assert.equal(revised.history?.length, 1)
  assert.equal(revised.history[0].version, 1)
  assert.equal(revised.history[0].body, savedReply.body)
  assert.equal(revised.history[0].replacedBy, 'm')
  assert.ok(await member(reply))
  assert.deepEqual(
    (await read.detail(1))?.comments.find((row) => row.id === 'reply'),
    revised,
  )
  assert.equal(await member(editReply), false)
  assert.ok(await admin({ action: 'close', discussionId: 'd', version: 2 }))
  assert.equal(await member(add), false)
  assert.deepEqual((await root())?.reactions, [{ kind: '+1', count: 1, viewerHasReacted: false }])
  assert.equal(await member({ ...comment, id: 'late' }), false)
  const closedComment = await root()
  assert.ok(await admin({ action: 'clear-answer', discussionId: 'd', version: 3 }))
  const cleared = await read.detail(1)
  assert.equal(cleared?.closed, true)
  assert.equal(cleared.answerId, null)
  assert.ok(await admin({ ...answer, version: 4 }))
  const accepted = await read.detail(1)
  assert.equal(accepted?.closed, true)
  assert.equal(accepted.answerId, 'c')
  assert.deepEqual(await root(), closedComment)
  assert.ok(await admin({ action: 'clear-answer', discussionId: 'd', version: 5 }))
  assert.ok(await admin({ action: 'reopen', discussionId: 'd', version: 6 }))
  assert.equal((await read.detail(1))?.comments.length, 2)
  assert.ok(await member(remove))
  const deleted = (await read.detail(1))?.comments.find((row) => row.id === 'c')
  assert.equal(deleted?.deleted, true)
  assert.equal(deleted.body, '')
  assert.equal(deleted.version, 2)
  assert.deepEqual(deleted.reactions, [])
  assert.deepEqual(deleted.history, [])
  assert.equal(await admin(add), false)
  assert.equal(await member(comment), false)
  assert.equal(await member({ ...reply, id: 'after-delete' }), false)
  assert.equal(await admin({ ...answer, version: 7 }), false)
  assert.equal((await read.detail(1))?.comments.find((row) => row.id === 'reply')?.parentId, 'c')
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await member({ ...add, commentId: 'reply' }), false)
  assert.equal(await member({ ...editReply, expectedVersion: 2 }), false)
  assert.equal(await member({ ...comment, id: 'late' }), false)
  assert.equal((await read.detail(1))?.comments.length, 2)
  // A still-readable Actor cannot reuse an old ownership scope after transfer.
  await db.doc('repositories/r').update({ ownerId: 'm' })
  assert.equal(await read.detail(1), undefined)
  assert.equal(await member({ ...add, commentId: 'reply' }), false)
  const transferred = firestoreDiscussions(db, {
    repositoryId: 'r',
    ownerId: 'm',
    ownerVersion: null,
    subject: 'm',
  }).reader
  assert.equal((await transferred.detail(1))?.comments.length, 2)
  await db.doc('repositories/r').update({ ownerId: 'organization:a' })
  await account.update({ version: 2, members: ['u'] })
  assert.deepEqual(await read.categories(), [])
  assert.equal(await read.detail(1), undefined)
})

void test('announcement category restricts publishing but permits ordinary authorized discussion', async (t) => {
  const db = firestoreTest(t)
  const scope = { repositoryId: 'r', ownerId: 'organization:a', subject: 'u', ownerVersion: 1 }
  await db
    .doc('accounts/organization:a')
    .set({ version: 1, members: ['u', 'm', 'writer', 'maintainer'], directOwners: ['u'] })
  await db.doc('users/u').set({ displayName: 'Owner' })
  await db.doc('users/m').set({ displayName: 'Member' })
  await db.doc('users/writer').set({ displayName: 'Writer' })
  await db.doc('users/maintainer').set({ displayName: 'Maintainer' })
  await db.doc('repositories/r').set({
    ownerId: 'organization:a',
    name: 'r',
    nameKey: 'r',
    archived: false,
    directRoles: [
      { uid: 'writer', role: 'write' },
      { uid: 'maintainer', role: 'maintain' },
    ],
  })
  const { submit: admin } = firestoreDiscussions(db, scope)
  const { submit: member, reader } = firestoreDiscussions(db, { ...scope, subject: 'm' })
  assert.equal(
    await admin({
      action: 'create-category',
      id: 'ann',
      name: 'Announcements',
      format: 'announcement',
    }),
    true,
  )
  const publish = {
    action: 'start',
    id: 'post',
    categoryId: 'ann',
    title: 'Release',
    body: 'Ready',
  } as const
  const writer = firestoreDiscussions(db, { ...scope, subject: 'writer' }).submit
  const maintainer = firestoreDiscussions(db, { ...scope, subject: 'maintainer' }).submit
  assert.equal(await member(publish), false)
  assert.equal(await writer(publish), false)
  assert.equal(await admin(publish), true)
  assert.equal(
    await writer({ action: 'create-category', id: 'ordinary', name: 'Ordinary', format: 'open' }),
    true,
  )
  assert.equal(await writer({ ...publish, id: 'normal', categoryId: 'ordinary' }), true)
  assert.equal(await maintainer({ ...publish, id: 'maintained' }), true)
  assert.equal(
    await writer({
      action: 'comment',
      id: 'writer-comment',
      discussionId: 'maintained',
      body: 'Thanks',
    }),
    true,
  )
  const revision = {
    action: 'revise-announcement' as const,
    discussionId: 'maintained',
    version: 1,
    title: 'Updated',
    body: 'New',
  }
  const withdraw = {
    action: 'withdraw-announcement' as const,
    discussionId: 'maintained',
    version: 2,
  }
  assert.equal(await writer(revision), false)
  assert.equal(await maintainer(revision), true)
  assert.equal(await writer(withdraw), false)
  assert.equal(await maintainer(withdraw), true)
  assert.equal(await admin(publish), true)
  assert.equal(await admin(publish), true)
  assert.equal((await reader.categories())[0]?.format, 'announcement')
  assert.equal((await reader.detail(1))?.question, false)
  assert.equal(
    await member({ action: 'comment', id: 'c', discussionId: 'post', body: 'Thanks' }),
    true,
  )
  assert.equal(
    await admin({ action: 'answer', discussionId: 'post', commentId: 'c', version: 1 }),
    false,
  )
  await db.doc('repositories/r').update({
    directRoles: [
      { uid: 'writer', role: 'write' },
      { uid: 'maintainer', role: 'write' },
    ],
  })
  assert.equal(await maintainer({ ...publish, id: 'late' }), false)
  assert.equal((await db.doc('discussions/late').get()).exists, false)
  await db.doc('accounts/organization:a').update({ version: 2, directOwners: [] })
  assert.equal(await admin({ ...publish, id: 'new' }), false)
})

void test('announcement revisions, recipient read receipts and withdrawal retain independent source semantics', async (t) => {
  const db = firestoreTest(t),
    work = firestoreUnitOfWork(db)
  const repositoryId = 'r',
    ownerId = 'organization:a'
  const scope = { repositoryId, ownerId, subject: 'u', ownerVersion: 1, ownerGeneration: 0 }
  await db.doc('accounts/' + ownerId).set({ version: 1, members: ['u', 'm'], directOwners: ['u'] })
  for (const id of ['u', 'm', 'outsider']) await db.doc('users/' + id).set({ displayName: id })
  const repo = db.doc('repositories/' + repositoryId)
  await repo.set({ ownerId, name: 'Repo', nameKey: 'repo', archived: false, ownerGeneration: 0 })
  const owner = firestoreDiscussions(db, scope)
  const reader = firestoreDiscussions(db, { ...scope, subject: 'm' })
  const categoryId = crypto.randomUUID(),
    id = crypto.randomUUID()
  const create = {
    action: 'create-category' as const,
    id: categoryId,
    format: 'announcement' as const,
    name: 'News',
  }
  assert.equal(v.parse(manageContract.input, { ...scope, ...create }).action, 'create-category')
  assert.equal(await owner.submit(create), true)
  const publish = { action: 'start' as const, id, categoryId, title: 'Release', body: 'First' }
  assert.equal(await reader.submit(publish), false)
  assert.equal(await owner.submit(publish), true)
  assert.deepEqual((await reader.reader.detail(1))?.announcement, {
    version: 1,
    ownerGeneration: 0,
  })
  const input = {
    subject: 'm',
    repositoryId,
    discussionId: id,
    ownerGeneration: 0,
    version: 1,
    action: 'read' as const,
  }
  const read = (change: Partial<typeof input> = {}) =>
    discussionAnnouncementReadForActor({ subject: 'm' }, { ...input, ...change }, work)
  const mark = (version: number) =>
    discussionAnnouncementReadForActor(
      { subject: 'm' },
      { ...input, action: 'mark', version },
      work,
    )
  assert.deepEqual(await read(), { status: 'ok', read: false })
  assert.deepEqual(await mark(1), { status: 'ok', read: true })
  assert.deepEqual(await mark(1), { status: 'ok', read: true })
  assert.deepEqual(
    await discussionAnnouncementReadForActor({ subject: 'u' }, { ...input, subject: 'u' }, work),
    { status: 'ok', read: false },
  )
  assert.deepEqual(
    await discussionAnnouncementReadForActor(
      { subject: 'outsider' },
      { ...input, subject: 'outsider' },
      work,
    ),
    { status: 'not-found' },
  )
  assert.equal(await owner.submit({ action: 'close', discussionId: id, version: 1 }), true)
  assert.deepEqual(await read(), { status: 'ok', read: true })
  assert.equal(await owner.submit({ action: 'reopen', discussionId: id, version: 2 }), true)
  const revision = {
    action: 'revise-announcement' as const,
    discussionId: id,
    version: 1,
    title: 'Release 2',
    body: 'Second',
  }
  assert.equal(v.parse(manageContract.input, { ...scope, ...revision }).action, revision.action)
  assert.equal(await reader.submit(revision), false)
  assert.deepEqual(
    (await Promise.all([owner.submit(revision), owner.submit(revision)])).sort((left, right) =>
      left < right ? -1 : left > right ? 1 : 0,
    ),
    [false, true],
  )
  assert.equal(await owner.submit(publish), true)
  assert.equal((await reader.reader.detail(1))?.body, 'Second')
  assert.equal((await reader.reader.detail(1))?.version, 3)
  assert.deepEqual(await read(), { status: 'conflict' })
  assert.deepEqual(await mark(1), { status: 'conflict' })
  assert.deepEqual(await read({ version: 2 }), { status: 'ok', read: false })
  assert.deepEqual(await mark(2), { status: 'ok', read: true })
  // A transfer resets receipt identity without rewriting the published record.
  await repo.update({ ownerGeneration: 1 })
  assert.deepEqual(await read({ version: 2 }), { status: 'conflict' })
  assert.deepEqual(await read({ version: 2, ownerGeneration: 1 }), { status: 'ok', read: false })
  assert.equal(
    await owner.submit({ action: 'withdraw-announcement', discussionId: id, version: 2 }),
    false,
  )
  const current = firestoreDiscussions(db, { ...scope, ownerGeneration: 1 })
  await repo.update({ archived: true })
  assert.equal(
    await current.submit({ action: 'withdraw-announcement', discussionId: id, version: 2 }),
    false,
  )
  await repo.update({ archived: false })
  assert.equal(
    await current.submit({ action: 'withdraw-announcement', discussionId: id, version: 1 }),
    false,
  )
  assert.equal(
    await current.submit({ action: 'withdraw-announcement', discussionId: id, version: 2 }),
    true,
  )
  assert.equal(await current.submit(publish), false)
  assert.equal(
    await current.submit({
      action: 'comment',
      discussionId: id,
      id: crypto.randomUUID(),
      body: 'Late',
    }),
    false,
  )
  assert.equal(await current.reader.detail(1), undefined)
  assert.deepEqual(await current.reader.list(), [])
  assert.deepEqual(await read({ version: 2, ownerGeneration: 1 }), { status: 'not-found' })
  assert.equal(
    await readFirestoreSnapshot(db, (tx) =>
      readPublishedDiscussionAnnouncement(tx, 'm', repositoryId, id),
    ),
    undefined,
  )
  const page = await firestoreRepositoryContentPage(db, {
    kind: 'discussion',
    subject: 'm',
    ownerId,
    repositoryId,
    assigned: false,
    limit: 20,
  })
  assert.deepEqual(page, [{ id, number: 0, title: '', closed: true, withdrawn: true }])
  assert.equal((await db.doc('discussions/' + id).get()).get('announcementVersion'), 3)
})

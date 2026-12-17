import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  processDueSourceReminders,
  sourceReminderForActor,
} from '../../src/bootstrap/operations/account/reminder/source-reminder.server.ts'
import { contract } from '../../src/contexts/account/contracts/operations/reminder/source-reminder.contract.ts'
import type { SourceReminderInput } from '../../src/contexts/account/contracts/operations/reminder/source-reminder.contract.ts'

const day = 86_400_000
const now = Date.parse('2027-01-14T03:00:00Z')

void test('source deadline reminders: personal subscription, current dates, idempotent delivery and revocation', async (t) => {
  const db = firestoreTest(t)
  const work = firestoreUnitOfWork(db)
  const milestone = { kind: 'milestone', repositoryId: 'r', milestoneId: 'm' } as const
  await Promise.all([
    db.doc('users/u').set({ displayName: 'Owner' }),
    db.doc('users/v').set({ displayName: 'Member' }),
    db.doc('users/x').set({ displayName: 'Outsider' }),
    db.doc('accounts/organization:a').set({ version: 1, members: ['u', 'v'], directOwners: ['u'] }),
    db
      .doc('repositories/r')
      .set({ ownerId: 'organization:a', name: 'repo', nameKey: 'repo', archived: false }),
    db.doc('milestones/m').set({
      repositoryId: 'r',
      number: 1,
      title: 'Release',
      description: '',
      state: 'open',
      version: 1,
      dueOn: '2027-01-15',
    }),
  ])
  const run = async (input: SourceReminderInput, subject = input.subject, time = now) =>
    v.parse(
      contract.output,
      await sourceReminderForActor({ subject }, v.parse(contract.input, input), work, time),
    )
  const get = async (subject: string) => {
    const result = await run({ action: 'read', subject, target: milestone })
    assert.equal(result.status, 'ok')
    assert.equal(result.status, 'ok')
    assert.ok(result.rows.at(0))
    return result.rows[0]
  }
  assert.equal((await run({ subject: 'x', action: 'read', target: milestone })).status, 'not-found')
  assert.equal((await run({ subject: 'u', action: 'list' }, 'v')).status, 'forbidden')
  const a = await get('u'),
    b = await get('v')
  const subscribe = (subject: string, row: typeof a) =>
    run({
      action: 'subscribe',
      subject,
      target: milestone,
      version: row.version,
      identity: row.source.identity,
      dueOn: row.source.dueOn,
    })
  assert.equal((await subscribe('u', a)).status, 'ok')
  assert.equal((await subscribe('v', b)).status, 'ok')
  assert.equal(await processDueSourceReminders(db, now), 0)
  assert.equal((await get('u')).delivery, null)
  assert.equal(await processDueSourceReminders(db, now + day), 0)
  const first = await get('u')
  assert.deepEqual(first.delivery, { dueOn: '2027-01-15', deliveredAt: now + day, read: false })
  assert.equal(await processDueSourceReminders(db, now + day), 0)
  assert.deepEqual((await get('u')).delivery, first.delivery)
  assert.equal(
    (
      await run({
        action: 'mark',
        subject: 'u',
        target: milestone,
        version: first.version,
        dueOn: first.delivery.dueOn,
        deliveredAt: first.delivery.deliveredAt,
      })
    ).status,
    'ok',
  )
  assert.equal((await get('u')).delivery?.read, true)
  assert.equal((await get('v')).delivery?.read, false)
  await db.doc('milestones/m').update({ dueOn: '2027-01-17', version: 2 })
  assert.equal((await get('u')).delivery, null)
  assert.equal(await processDueSourceReminders(db, now + 2 * day), 0)
  assert.equal((await get('u')).delivery, null)
  await db.doc('accounts/organization:a').update({ members: ['u'], version: 2 })
  assert.deepEqual(await run({ action: 'list', subject: 'v' }), { status: 'ok', rows: [] })
  assert.equal(await processDueSourceReminders(db, now + 3 * day), 0)
  const revised = await get('u')
  assert.deepEqual(revised.delivery, {
    dueOn: '2027-01-17',
    deliveredAt: now + 3 * day,
    read: false,
  })
  assert.equal(
    (await run({ action: 'cancel', subject: 'u', target: milestone, version: revised.version }))
      .status,
    'ok',
  )
  assert.equal(await processDueSourceReminders(db, now + 4 * day), 0)
  assert.deepEqual(await run({ action: 'list', subject: 'u' }), { status: 'ok', rows: [] })
  assert.equal((await subscribe('u', a)).status, 'conflict')
  const current = await get('u')
  assert.equal((await subscribe('u', current)).status, 'ok')
  await db.doc('repositories/r').update({ ownerGeneration: 1 })
  assert.deepEqual(await run({ action: 'list', subject: 'u' }), { status: 'ok', rows: [] })
  assert.equal(await processDueSourceReminders(db, now + 4 * day), 0)
  assert.equal((await get('u')).enabled, false)
})

void test('project date reminder is scoped to the exact item and field and stops after source closure or revocation', async (t) => {
  const db = firestoreTest(t),
    work = firestoreUnitOfWork(db)
  const target = { kind: 'project-date', projectId: 'p', itemId: 'i', fieldId: 'due' } as const
  await Promise.all([
    db.doc('users/u').set({ displayName: 'Owner' }),
    db.doc('users/v').set({ displayName: 'Viewer' }),
    db.doc('projects/p').set({ ownerId: 'u', number: 1, title: 'Plan' }),
    db.doc('projects/p/fields/due').set({ id: 'due', name: 'Due', kind: 'date', options: [] }),
    db.doc('projects/p/fields/status').set({
      id: 'status',
      name: 'Status',
      kind: 'single-select',
      role: 'status',
      options: [{ id: 'done', name: 'Done' }],
    }),
    db.doc('projects/p/items/i').set({
      kind: 'draft',
      title: 'Draft',
      fieldValues: [{ fieldId: 'due', value: '2027-01-14', version: 1 }],
    }),
    db.doc('projects/q').set({ ownerId: 'v', number: 1, title: 'Another' }),
    db.doc('projects/q/items/i').set({
      kind: 'draft',
      title: 'Another item',
      fieldValues: [{ fieldId: 'due', value: '2027-01-14', version: 1 }],
    }),
  ])
  const run = async (input: SourceReminderInput) =>
    v.parse(
      contract.output,
      await sourceReminderForActor(
        { subject: input.subject },
        v.parse(contract.input, input),
        work,
        now,
      ),
    )
  assert.equal((await run({ action: 'read', subject: 'v', target })).status, 'not-found')
  assert.equal(
    (await run({ action: 'read', subject: 'u', target: { ...target, projectId: 'q' } })).status,
    'not-found',
  )
  const read = await run({ action: 'read', subject: 'u', target })
  assert.ok(read.status === 'ok' && read.rows[0])
  const row = read.rows[0]
  assert.equal(
    (
      await run({
        action: 'subscribe',
        subject: 'u',
        target,
        version: row.version,
        identity: row.source.identity,
        dueOn: row.source.dueOn,
      })
    ).status,
    'ok',
  )
  assert.equal(await processDueSourceReminders(db, now), 0)
  const delivered = await run({ action: 'list', subject: 'u' })
  assert.ok(delivered.status === 'ok' && delivered.rows[0]?.delivery?.dueOn === '2027-01-14')
  await db.doc('projects/p/items/i').update({
    fieldValues: [
      { fieldId: 'due', value: '2027-01-14', version: 1 },
      { fieldId: 'status', value: 'done', version: 1 },
    ],
  })
  assert.deepEqual(await run({ action: 'list', subject: 'u' }), { status: 'ok', rows: [] })
  assert.equal(await processDueSourceReminders(db, now + day), 0)
  const record = (await db.collection('sourceReminderSubscriptions').get()).docs[0]
  assert.equal(record.get('enabled'), false)
  assert.equal(record.get('delivery'), null)
  assert.equal((await db.doc('projects/p/items/i').get()).get('title'), 'Draft')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import {
  readContributionIssues,
  readContributions,
  readRepositoryContributors,
} from '../../../../../bootstrap/dependencies/repository/firestore/contributions.server.ts'
import { contributionPeriod } from '../../../domain/contribution/period.ts'

void test('跨庫 Issue 貢獻依建立者與 UTC 計數，明細分頁且撤權後消失', async (t) => {
  const db = firestoreTest(t)
  const year = 2024
  const date = '2024-02-29'
  const time = Date.parse(date + 'T14:00:00Z')
  const ownerId = 'organization:work'
  const batch = db.batch()
  batch.set(db.doc('accounts/' + ownerId), {
    members: ['viewer'],
    directOwners: ['viewer'],
    version: 1,
  })
  batch.set(db.doc('repositories/work'), { ownerId, name: 'Work', archived: false })
  batch.set(db.doc('repositories/private'), { ownerId: 'author', name: 'Private', archived: false })
  for (let i = 0; i < 25; i++)
    batch.set(db.doc('issues/' + i), {
      number: i + 1,
      title: 'Issue ' + i,
      repositoryId: i === 22 ? 'private' : 'work',
      createdBy: i === 23 ? 'another' : 'author',
      createdAt: i === 24 ? Date.UTC(2025, 0, 1) : time,
    })
  await batch.commit()
  const source = { ownerId, repositoryId: 'work' }
  const contributors = {
    status: 'ok',
    contributors: [
      { uid: 'author', count: 23 },
      { uid: 'another', count: 1 },
    ],
  }
  assert.deepEqual(await readRepositoryContributors(db, 'viewer', source), contributors)
  assert.deepEqual(
    await readRepositoryContributors(db, 'viewer', { ...source, ownerId: 'viewer' }),
    {
      status: 'not-found',
    },
  )
  const summary = await readContributions(db, 'viewer', 'author', year)
  assert.equal(summary.daily.length, 366)
  assert.equal(
    summary.daily.reduce((n, d) => n + d.count, 0),
    22,
  )
  assert.equal(summary.daily.find((d) => d.date === date)?.count, 22)
  assert.deepEqual(summary.months, [
    { month: '2024-02', repositories: [{ id: 'work', name: 'Work', count: 22 }] },
  ])
  const input = { profileId: 'author', repositoryId: 'work', date, year }
  const first = await readContributionIssues(db, 'viewer', input)
  assert.equal(first.rows.length, 20)
  assert.ok(first.next)
  const rest = await readContributionIssues(db, 'viewer', { ...input, after: first.next })
  assert.equal(new Set([...first.rows, ...rest.rows].map((r) => r.id)).size, 22)
  assert.equal(rest.next, null)
  await db.doc('accounts/' + ownerId).update({ members: [], directOwners: [] })
  assert.deepEqual(await readRepositoryContributors(db, 'viewer', source), { status: 'not-found' })
  assert.equal((await readContributions(db, 'viewer', 'author', year)).months.length, 0)
  assert.deepEqual(await readContributionIssues(db, 'viewer', input), { rows: [], next: null })
  assert.deepEqual(contributionPeriod(undefined, Date.UTC(2025, 0, 1)), {
    from: Date.UTC(2024, 0, 2),
    until: Date.UTC(2025, 0, 2),
  })
})

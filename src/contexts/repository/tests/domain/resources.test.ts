import assert from 'node:assert/strict'
import test from 'node:test'
import { repositoryReference } from '../../domain/repository/repository.ts'
import { RepositoryResources } from '../fixtures/repository-resources.ts'

const owner = { id: 'user', kind: 'User' } as const
const repo = repositoryReference('r1', 'Demo', owner)

void test('issue and discussion each have their own sequence per repository, including retries', async () => {
  const registry = new RepositoryResources()
  const [issue, discussion, retry] = await Promise.all(
    (['Issue', 'Discussion', 'Issue'] as const).map((kind) =>
      Promise.try(() => registry.register(repo, kind, kind.toLowerCase())),
    ),
  )
  assert.equal('number' in issue && issue.number, 1)
  assert.equal('number' in discussion && discussion.number, 1)
  assert.equal(retry, issue)
  assert.throws(() => registry.register(repo, 'Discussion', 'issue'), /another kind/)
  const other = registry.register(repositoryReference('r2', 'Demo', owner), 'Discussion', 'issue')
  assert.equal('number' in other && other.number, 1)
  assert.equal(registry.resolve(other), other)
})

void test('wiki, label and milestone stay with the repository across rename and transfer', () => {
  const registry = new RepositoryResources()
  const transferred = repositoryReference(repo.id, 'Renamed', { id: 'org', kind: 'Organization' })
  for (const kind of ['Wiki', 'Label', 'Milestone'] as const) {
    const original = registry.register(repo, kind, kind.toLowerCase())
    assert.equal('number' in original, false)
    assert.equal(registry.register(transferred, kind, original.resourceId), original)
    assert.equal(
      registry.resolve({ repositoryId: transferred.id, resourceId: original.resourceId }),
      original,
    )
    assert.equal(
      registry.resolve({ repositoryId: 'other', resourceId: original.resourceId }),
      undefined,
    )
  }
  const issue = registry.register(transferred, 'Issue', 'issue')
  assert.equal('number' in issue && issue.number, 1)
})

void test('repository labels keep their assignments when renamed and reject cross-repository edits', () => {
  const registry = new RepositoryResources()
  const issue = registry.register(repo, 'Issue', 'i')
  const discussion = registry.register(repo, 'Discussion', 'd')
  const bug = registry.saveLabel(repo, 'l1', { name: 'Bug', color: '#AA0000' })
  const docs = registry.saveLabel(repo, 'l2', { name: 'Docs', color: 'ffffff' })
  assert.equal(bug.details.color, 'aa0000')
  assert.throws(() => registry.saveLabel(repo, 'l3', { name: 'BUG', color: 'ffffff' }))
  assert.throws(() => registry.saveLabel(repo, 'l3', { name: 'test', color: 'red' }))
  const other = repositoryReference('other', 'Other', owner)
  const foreign = registry.saveLabel(other, 'l1', bug.details)
  for (const target of [issue, discussion]) {
    registry.setLabels(target, [bug, docs, bug])
    registry.saveLabel(repo, 'l1', { ...bug.details, name: 'Defect' })
    assert.throws(() => registry.setLabels(target, [foreign]))
    assert.deepEqual(registry.resolve(target), { ...target, labelIds: ['l1', 'l2'] })
    registry.setLabels(target, [])
    assert.deepEqual(registry.resolve(target), { ...target, labelIds: [] })
  }
})

void test('milestones have an independent number, a lifecycle and one assignment per issue', () => {
  const registry = new RepositoryResources()
  const first = registry.saveMilestone(repo, 'm1', { title: 'Launch', dueOn: '2028-02-29' })
  const next = registry.saveMilestone(repo, 'm2', { title: 'Follow-up' })
  assert.equal(first.details.state, 'open')
  assert.equal(first.milestoneNumber, 1)
  assert.equal(next.milestoneNumber, 2)
  assert.throws(() => registry.saveMilestone(repo, 'm1', { title: 'Launch', dueOn: '2027-02-29' }))
  for (const state of ['closed', 'open'] as const) {
    const updated = registry.saveMilestone(repo, 'm1', { ...first.details, state })
    assert.equal(updated.details.state, state)
    assert.equal(updated.milestoneNumber, 1)
  }
  const issue = registry.register(repo, 'Issue', 'i')
  for (const milestone of [first, next, null]) {
    registry.setMilestone(issue, milestone)
    assert.deepEqual(registry.resolve(issue), { ...issue, milestoneId: milestone?.resourceId })
  }
  assert.throws(() => registry.setMilestone(registry.register(repo, 'Discussion', 'd'), first))
  const foreign = registry.saveMilestone(
    repositoryReference('other', 'Other', owner),
    'm1',
    first.details,
  )
  assert.throws(() => registry.setMilestone(issue, foreign))
})

void test('Insights exposes repository-local Pulse activity and Settings reads current metadata', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 })
  const registry = new RepositoryResources()
  const other = repositoryReference('other', 'Other', owner)
  registry.register(repo, 'Issue', 'pulse')
  registry.register(repo, 'Issue', 'pulse')
  registry.register(other, 'Issue', 'i')
  t.mock.timers.tick(1000)
  registry.register(repo, 'Discussion', 'settings')
  assert.deepEqual(registry.insights(repo, new Date(1000), new Date(2000)), {
    repositoryId: repo.id,
    slug: 'pulse',
    displayName: 'Insights',
    issuesOpened: 1,
    discussionsOpened: 0,
  })
  assert.equal(registry.insights(repo, new Date(2000), new Date(3000)).discussionsOpened, 1)
  assert.throws(() => registry.insights(repo, new Date(2000), new Date(1000)))
  const renamed = repositoryReference(repo.id, 'Renamed', owner)
  assert.deepEqual(registry.settings(renamed), {
    repositoryId: repo.id,
    slug: 'settings',
    displayName: 'Settings',
    name: 'Renamed',
    owner,
  })
})

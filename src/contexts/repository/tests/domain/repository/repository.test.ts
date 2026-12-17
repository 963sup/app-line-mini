import {
  repositoryCollaborators,
  repositoryDisclosure,
} from '../../../domain/repository/directory.ts'
import {
  acceptsRepositoryScope,
  changeDirectGrant,
  changeRepositoryTeamGrant,
  repositoryTeamDirectory,
} from '../../../domain/repository/grants.ts'
import {
  changeRepositoryPublication,
  matchesRepositoryCreation,
  matchesRepositoryMove,
  transferRepositoryOwnership,
} from '../../../domain/repository/governance.ts'
import { repositoryAddress } from '../../../domain/location/address.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canDiscardInitialVersionHistory,
  commitToBranch,
  initialVersionState,
} from '../../../domain/repository/version-state.ts'
import {
  createRepository,
  repositoryReference,
  repositoryRetentionChecks,
  validRepositoryCreation,
} from '../../../domain/repository/repository.ts'
import type { RepositoryOwner } from '../../../domain/repository/repository.ts'

for (const kind of ['User', 'Organization'] as const) {
  void test(`a ${kind} account can own a repository`, () => {
    const creation = createRepository(
      { id: 'repo-1', name: ' Demo ', owner: { id: 'owner-1', kind } },
      'creator',
      1,
    )
    const repository = creation.repository
    assert.equal(creation.version.defaultBranch, 'main')
    assert.equal(creation.version.branches.length, 1)
    assert.equal(creation.version.branches[0].headCommitId, null)
    assert.deepEqual(creation.version.commits, [])
    assert.deepEqual(repository, { id: 'repo-1', name: 'Demo', owner: { id: 'owner-1', kind } })
  })
}

void test('an Enterprise account cannot own a repository', () => {
  assert.throws(
    () =>
      repositoryReference('repo-1', 'Demo', {
        id: 'enterprise-1',
        kind: 'Enterprise',
      } as unknown as RepositoryOwner),
    /must be a User or an Organization/,
  )
})

void test('repository ID, name and owner ID are required', () => {
  for (const [id, name, ownerId] of [
    [' ', 'Demo', 'owner'],
    ['repo', ' ', 'owner'],
    ['repo', 'Demo', ' '],
  ]) {
    assert.throws(() => repositoryReference(id, name, { id: ownerId, kind: 'User' }), /required/)
  }
})

void test('地址允許自由格式，只有明確傳入 null 才能清除', () => {
  assert.equal(repositoryAddress('  12 Main St, Apt 3  '), '12 Main St, Apt 3')
  assert.equal(repositoryAddress(null), null)
  for (const value of [undefined, ' ', 42, '路'.repeat(513)])
    assert.throws(() => repositoryAddress(value))
})

void test('only an untouched automatically provisioned empty root can be discarded', () => {
  const facts = { id: 'root', at: 1 }
  const result = commitToBranch(initialVersionState('repo', 'actor', 1)!, 'main', null, null, {
    ...facts,
    authorId: 'actor',
    message: 'Initialize versioned data',
  })
  assert.equal(result.status, 'ok')
  const explicit = result.state
  // Only historical data can contain the old automatic-creation marker.
  const initial = { ...explicit, creationOnly: true as const }
  assert.equal(initial.branches[0].headCommitId, initial.commits[0].id)
  assert.equal(initial.commits[0].authorId, 'actor')
  assert.equal(canDiscardInitialVersionHistory(initial), true)
  assert.equal(canDiscardInitialVersionHistory(explicit), false)
  assert.equal(canDiscardInitialVersionHistory({ ...initial, creationOnly: undefined }), false)
  assert.equal(canDiscardInitialVersionHistory({ ...initial, retiredBranches: ['old'] }), false)
  assert.equal(
    canDiscardInitialVersionHistory({
      ...initial,
      branches: [{ ...initial.branches[0], protected: true }],
    }),
    false,
  )
  assert.equal(initialVersionState('repo', '', facts.at), undefined)
})

void test('the first content commit creates one main HEAD with no parent or synthetic history', () => {
  const result = commitToBranch(
    initialVersionState('repo', 'actor', 1)!,
    'main',
    null,
    { resourceId: 'guide', content: 'hello' },
    { id: 'first', authorId: 'actor', at: 2, message: 'Write guide' },
  )
  assert.equal(result.status, 'ok')
  const initial = result.state
  assert.equal(initial.branches.length, 1)
  assert.equal(initial.branches[0].name, 'main')
  assert.equal(initial.branches[0].headCommitId, 'first')
  assert.equal(initial.commits.length, 1)
  assert.equal(initial.commits[0].parentId, null)
  assert.equal(initial.commits[0].message, 'Write guide')
  assert.deepEqual(initial.commits[0].snapshot, [
    {
      kind: 'data',
      resourceId: 'guide',
      sourceRepositoryId: 'repo',
      revisionId: 'first',
      content: 'hello',
    },
  ])
  assert.equal(canDiscardInitialVersionHistory(initial), false)
})

void test('initial branch exists without a commit and its identity survives the first push', () => {
  const state = initialVersionState('repo', 'creator', 1)!
  assert.equal(state.defaultBranch, 'main')
  assert.deepEqual(state.commits, [])
  assert.deepEqual(state.branches, [
    {
      name: 'main',
      repositoryId: 'repo',
      rootRepositoryId: 'repo',
      createdBy: 'creator',
      createdAt: 1,
      headCommitId: null,
    },
  ])
  assert.equal(canDiscardInitialVersionHistory(state), true)
  const result = commitToBranch(
    state,
    'main',
    null,
    { resourceId: 'guide', content: 'hello' },
    { id: 'first', authorId: 'writer', at: 2, message: 'First commit' },
  )
  assert.equal(result.status, 'ok')
  const first = result.state
  assert.equal(first.commits[0].authorId, 'writer')
  assert.equal(first.commits[0].parentId, null)
  assert.deepEqual(first.branches[0], { ...state.branches[0], headCommitId: 'first' })
  assert.equal(canDiscardInitialVersionHistory(first), false)
  assert.equal(
    commitToBranch(first, 'main', null, null, {
      id: 'second',
      authorId: 'writer',
      at: 3,
      message: 'Invalid root',
    }).status,
    'conflict',
  )
  const next = commitToBranch(
    first,
    'main',
    'first',
    { resourceId: 'guide', content: 'second' },
    { id: 'second', authorId: 'writer', at: 3, message: 'Second commit' },
  )
  assert.equal(next.status, 'ok')
  assert.equal(next.state.commits[1].parentId, 'first')
  assert.deepEqual(next.state.branches[0], { ...state.branches[0], headCommitId: 'second' })
})

void test('creation rejects absent or mismatched default branches and invalid history', () => {
  const creation = createRepository(
    { id: 'repo', name: 'Repo', owner: { id: 'actor', kind: 'User' } },
    'actor',
    1,
  )
  assert.equal(validRepositoryCreation(creation), true)
  for (const version of [
    { ...creation.version, branches: [] },
    { ...creation.version, defaultBranch: 'missing' },
    { ...creation.version, repositoryId: 'other' },
    {
      ...creation.version,
      branches: [{ ...creation.version.branches[0], headCommitId: 'missing' }],
    },
  ])
    assert.equal(validRepositoryCreation({ ...creation, version }), false)
  assert.equal(
    commitToBranch(
      creation.version,
      'main',
      null,
      { resourceId: 'missing', content: null },
      { id: 'first', authorId: 'actor', at: 2, message: 'delete' },
    ).status,
    'invalid',
  )
})

void test('沒有前一版的公開設定不能以負版本重送', () => {
  const root = { archived: false }
  assert.equal(changeRepositoryPublication(root, { visible: false, version: -1 }), undefined)
  assert.deepEqual(changeRepositoryPublication(root, { visible: false, version: 0 }), {
    visible: false,
    version: 1,
  })
  const visibility = { visible: true, version: Number.MAX_SAFE_INTEGER }
  assert.equal(
    changeRepositoryPublication(
      { ...root, visibility },
      {
        visible: true,
        version: visibility.version - 1,
      },
    ),
    'replay',
  )
})

void test('transfer invalidates prior ACLs and publication, receipt replay is generation-bound', () => {
  const current = {
    ownerId: 'a',
    archived: false,
    accessVersion: 5,
    governanceVersion: 2,
    visibility: { visible: true, version: 3 },
  }
  const move = { sourceOwnerId: 'a', destinationOwnerId: 'b', expectedVersion: 2 }
  const receipt = { ...move, destinationGeneration: 1 }
  const changed = transferRepositoryOwnership(current, move)
  assert.deepEqual(changed, {
    ownerId: 'b',
    ownerGeneration: 1,
    accessVersion: 6,
    governanceVersion: 3,
    directRoles: [],
    directReaders: [],
    teamReads: [],
    visibility: { visible: false, version: 4 },
  })
  assert.equal(matchesRepositoryMove({ ...current, ...changed }, move, receipt), true)
  assert.equal(
    matchesRepositoryMove({ ...current, ...changed, ownerGeneration: 3 }, move, receipt),
    false,
  )
  assert.equal(matchesRepositoryCreation({ ...current, ownerGeneration: 2 }, 'a'), false)
  assert.equal(transferRepositoryOwnership(current, { ...move, expectedVersion: 1 }), undefined)
  assert.equal(
    transferRepositoryOwnership({ ...current, accessVersion: Number.MAX_SAFE_INTEGER }, move),
    undefined,
  )
  const archived = { ...current, archived: true }
  assert.equal(changeRepositoryPublication(archived, { visible: true, version: 3 }), undefined)
  assert.deepEqual(changeRepositoryPublication(archived, { visible: false, version: 3 }), {
    visible: false,
    version: 4,
  })
  assert.equal(
    changeRepositoryPublication({ ...archived, ...changed }, { visible: false, version: 3 }),
    'replay',
  )
})

void test('grant decisions reject stale authority and allow cleanup after archival', () => {
  const state = {
    ownerId: 'a',
    archived: false,
    directReaders: ['u'],
    teamReads: [{ id: 't', incarnation: 'new' }],
  }
  const grant = { uid: 'u', action: 'grant-direct', version: 0 } as const
  assert.deepEqual(changeDirectGrant(state, grant, false), { status: 'check-user' })
  assert.deepEqual(changeDirectGrant(state, grant, false, false), { status: 'invalid' })
  assert.deepEqual(changeDirectGrant(state, grant, false, true), { status: 'ok' })
  assert.deepEqual(changeDirectGrant({ ...state, archived: true }, grant, false), {
    status: 'conflict',
  })
  assert.deepEqual(
    changeDirectGrant({ ...state, archived: true }, { ...grant, action: 'revoke-direct' }, false),
    { status: 'ok', update: { accessVersion: 1, directReaders: [] } },
  )
  assert.equal(
    changeRepositoryTeamGrant(state, { id: 't', incarnation: 'old' }, 'revoke'),
    'replay',
  )
  const access = {
    ownerId: 'a',
    ownerGeneration: 2,
    ownerVersion: 3,
    writeRole: true,
    canMaintain: false,
    canRead: true,
    canTriage: true,
  }
  assert.equal(acceptsRepositoryScope(access, access, 'write'), true)
  assert.equal(acceptsRepositoryScope(access, { ...access, ownerGeneration: 3 }, 'write'), false)
  assert.equal(acceptsRepositoryScope(access, { ...access, ownerVersion: 4 }, 'write'), false)
})

void test('summary access cannot reveal private directory facts or grant a profile lookup', () => {
  const summary = {
    canRead: false,
    summaryOnly: true,
    owner: false,
    canWrite: false,
    canManageAccess: false,
    maintainRole: false,
  }
  assert.deepEqual(repositoryDisclosure(summary, 'directory', true), {
    directory: true,
    viewGeneration: false,
    collaborationRole: false,
    addressCenter: false,
    modifiedAt: false,
    governanceVersion: false,
  })
  assert.equal(
    repositoryDisclosure({ ...summary, summaryOnly: false }, 'directory', true),
    undefined,
  )
  assert.equal(repositoryDisclosure(summary, 'activity', false)?.modifiedAt, false)
  assert.equal(
    repositoryDisclosure({ ...summary, summaryOnly: false, canRead: true }, 'directory', true)
      ?.viewGeneration,
    true,
  )
  const directory = repositoryCollaborators(
    { ownerId: 'o', directReaders: ['reader', 'member'] },
    ['reader', 'member'],
    (uid) => ({
      role: uid === 'member' ? 'read' : undefined,
      sources: [],
      outsideCollaborator: false,
    }),
  )
  assert.deepEqual(directory.collaborators, ['member'])
  assert.deepEqual(directory.alsoHasAccess, ['member'])
})

void test('team listings bind grants to the same current team and owner, preserving each view order', () => {
  const ownerAccountId = 'organization:a'
  const teams = [
    { id: 'old-id', name: 'Legacy', ownerAccountId },
    { id: 't', name: 'Team', ownerAccountId, incarnation: 'current' },
    { id: 'f', name: 'Foreign', ownerAccountId: 'organization:other' },
  ]
  const current = { id: 't', incarnation: 'current', role: 'write' }
  const legacy = { id: 'old-id', incarnation: 'old-id' }
  const grants = [
    { id: 't', incarnation: 'old', role: 'admin' },
    current,
    legacy,
    { id: 'f', incarnation: 'f' },
  ]
  const directory = repositoryTeamDirectory(ownerAccountId, teams)
  assert.deepEqual(directory.teams, [
    { id: 'old-id', name: 'Legacy' },
    { id: 't', name: 'Team' },
  ])
  assert.deepEqual(directory.currentGrants(grants), [current, legacy])
  const malformed = { id: 'deleted' } as { id: string; incarnation: string }
  assert.deepEqual(directory.currentGrants([malformed]), [])
  assert.deepEqual(directory.assignedTeams([current, { ...current, role: 'admin' }]), [
    { id: 't', name: 'Team', role: 'write' },
  ])
  assert.deepEqual(directory.assignedTeams(grants), [
    { id: 'old-id', name: 'Legacy', role: 'read' },
    { id: 't', name: 'Team', role: 'write' },
  ])
  assert.deepEqual(repositoryTeamDirectory('organization:missing', teams).currentGrants(grants), [])
})

void test('empty removal preserves used and foreign history and checks all retained evidence', () => {
  const empty = initialVersionState('repo', 'actor', 1)!
  assert.equal(repositoryRetentionChecks('other', empty), undefined)
  assert.equal(
    repositoryRetentionChecks('repo', { ...empty, retiredBranches: ['feature'] }),
    undefined,
  )
  const checks = repositoryRetentionChecks('repo', empty)
  assert.ok(checks)
  assert.deepEqual(checks, repositoryRetentionChecks('repo', undefined))
  assert.deepEqual(
    checks.map((entry) => entry.kind),
    [
      'run',
      'appointment',
      'calendar-entry',
      'issue',
      'discussion',
      'wiki',
      'agreement',
      'activity',
      'label',
      'milestone',
    ],
  )
  assert.deepEqual(
    checks.find((entry) => entry.kind === 'label'),
    { kind: 'label', deleted: false },
  )
  assert.deepEqual(
    checks.find((entry) => entry.kind === 'milestone'),
    { kind: 'milestone', states: ['open', 'closed'] },
  )
})

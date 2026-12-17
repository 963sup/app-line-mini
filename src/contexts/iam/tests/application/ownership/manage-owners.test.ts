import { readInvitations } from '../../../application/queries/grant/read-invitations.ts'
import { invitationAuthority } from '../../../application/services/grant/invitation-authority.ts'
import { readAccountGovernance } from '../../../application/queries/ownership/read-account-governance.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  joinInvitedMembership,
  readOwnershipFacts,
  readOwnershipFactsById,
  resolveResourceWriteOwner,
  stageAccountRemoval,
} from '../../../application/services/ownership/ownership.ts'
import { changeOwnership } from '../../../domain/relationship/ownership.ts'
import { manageOwners } from '../../../application/commands/ownership/manage-owners.ts'
import type { OwnershipServices } from '../../../application/ports/out/ownership/manage-owners.ts'

void test('ownership transfer needs an existing member and replaces the initiating Owner', async () => {
  const facts = { members: ['a', 'b'], directOwners: ['a'] }
  const services: OwnershipServices = {
    setVisibility: () => Promise.try(() => assert.fail()),
    rename: () => Promise.try(() => assert.fail()),
    remove: () => Promise.try(() => assert.fail()),
    create: () => Promise.try(() => assert.fail()),
    inspect: () => Promise.try(() => assert.fail()),
    change(subject, { action, userId }) {
      return Promise.try(() => {
        const next = changeOwnership(facts, action, subject, userId)
        if (!next) return { status: 'invalid' }
        assert.deepEqual(next.directOwners, ['b'])
        return { status: 'ok', version: 2 }
      })
    },
  }
  for (const [userId, status] of [
    ['b', 'ok'],
    ['x', 'invalid'],
  ])
    assert.equal(
      (
        await manageOwners(
          'a',
          { accountId: 'org', action: 'transfer', expectedVersion: 1, userId },
          services,
        )
      ).status,
      status,
    )
})

void test('邀請授權的 Account 加入只寫當前版本，重送或拒絕不發布異動', async () => {
  const facts = { id: 'org', version: 2, members: ['owner'], directOwners: ['owner'] }
  const changes: Array<string> = []
  const ports = {
    read: () => Promise.resolve(facts),
    save: (_id: string, version: number, members: Array<string>) =>
      Promise.try(() => {
        assert.equal(version, 2)
        assert.deepEqual(members, ['owner', 'new'])
        facts.members = members
        return true
      }),
    publishAccessChange: (uid: string) => {
      changes.push(uid)
    },
  }
  assert.equal(await joinInvitedMembership('org', 'new', 1, ports), false)
  assert.equal(await joinInvitedMembership('other', 'new', 2, ports), false)
  assert.deepEqual(changes, [])
  assert.equal(await joinInvitedMembership('org', 'new', 2, ports), true)
  assert.equal(await joinInvitedMembership('org', 'new', 2, ports), true)
  facts.version = Number.MAX_SAFE_INTEGER
  assert.equal(await joinInvitedMembership('org', 'new', facts.version, ports), true)
  assert.equal(await joinInvitedMembership('org', 'another', facts.version, ports), false)
  assert.deepEqual(changes, ['new'])
})

void test('寫入資格以當前直接 Owner 和相符帳戶版本為準，撤權後失效', async () => {
  const id = 'organization:a'
  const facts = { id, version: 7, members: ['u'], directOwners: ['u'] }
  const resolve = (target?: string) =>
    resolveResourceWriteOwner('u', target, () => Promise.resolve(facts))
  assert.deepEqual(await resolve(), { id: 'u' })
  assert.equal(await resolve('organization:b'), undefined)
  assert.equal(await resolve('enterprise:a'), undefined)
  assert.deepEqual(await resolve(id), { id, version: 7 })
  facts.version++
  facts.directOwners = []
  assert.equal(await resolve(id), undefined)
})

void test('撤銷治理帳戶需同時通過版本、子組織與兩種資源檢查，失敗後不可繼續讀寫', async () => {
  const events: Array<string> = []
  const ports = {
    read: () => Promise.resolve({ version: 4, members: ['m'] }),
    hasChildren: () => Promise.resolve(false),
    hasOwnedRepositories: () => Promise.resolve(false),
    hasOwnedProjects: () => {
      events.push('project')
      return Promise.resolve(false)
    },
    remove: (members: ReadonlyArray<string>) => {
      events.push(...members)
    },
  }
  assert.equal(await stageAccountRemoval(3, ports), false)
  assert.equal(
    await stageAccountRemoval(4, { ...ports, hasOwnedRepositories: () => Promise.resolve(true) }),
    false,
  )
  assert.deepEqual(events, [])
  assert.ok(await stageAccountRemoval(4, ports))
  assert.deepEqual(events, ['project', 'm'])
})

void test('治理清單拒絕錯置帳戶且只揭露當前歸附企業及直接名冊內的 Owner', async () => {
  const org = {
    id: 'organization:current',
    kind: 'Organization' as const,
    version: 4,
    directOwners: ['a', 'former'],
    members: ['a'],
    enterpriseId: 'enterprise:parent',
  }
  const parent = {
    id: org.enterpriseId,
    kind: 'Enterprise' as const,
    version: 4,
    directOwners: ['owner', 'former'],
    members: ['owner'],
  }
  const inspect = (id: string, enterprise = parent) =>
    readAccountGovernance(
      'a',
      id,
      (key) => Promise.resolve(key === id ? org : enterprise),
      () => Promise.try(() => assert.fail()),
    )
  assert.deepEqual(await inspect('organization:other'), { status: 'forbidden' })
  const expected = {
    status: 'ok',
    kind: 'Organization',
    organizationOwners: ['a'],
    owners: ['owner'],
  }
  assert.deepEqual(await inspect(org.id), expected)
  assert.deepEqual(await inspect(org.id, { ...parent, id: 'enterprise:other' }), {
    ...expected,
    owners: [],
  })
})

void test('批次和單筆帳戶查詢都不能把另一份名冊配給相同版次的來源', async () => {
  const id = 'organization:a'
  const first = {
    kind: 'Organization' as const,
    id,
    version: 5,
    members: ['owner'],
    directOwners: ['owner'],
  }
  const foreign = { ...first, id: 'organization:b' }
  const unrequested = { ...first, id: 'organization:c' }
  assert.equal(await readOwnershipFacts(id, () => Promise.resolve(foreign)), undefined)
  const result = await readOwnershipFactsById([id, foreign.id], () =>
    Promise.resolve([
      { id, facts: first },
      { id: foreign.id, facts: first },
      { id: unrequested.id, facts: unrequested },
    ]),
  )
  assert.deepEqual([...result.keys()], [id])
  assert.deepEqual(result.get(id), await readOwnershipFacts(id, () => Promise.resolve(first)))
})

void test('邀請授權與外部協作者名單不得沿用同版異帳戶的資格', async () => {
  const ownerId = 'enterprise:owner'
  const sources = {
    userExists: () => Promise.resolve(true),
    inspect: () => Promise.try(() => assert.fail()),
    ownership: () =>
      Promise.resolve({ id: ownerId, version: 2, members: ['a'], directOwners: ['a'] }),
    list: () => Promise.resolve([]),
    organizations: () => Promise.resolve(['organization:o']),
    collaborators: () => Promise.try(() => assert.fail('異帳戶名冊不得用於協作者分類')),
  }
  assert.equal(await invitationAuthority(sources, 'a', { ownerId: 'organization:o' }), undefined)
  assert.deepEqual(
    await readInvitations('a', { view: 'governance', target: { ownerId } }, sources, 10),
    { status: 'ok', rows: [], outside: [] },
  )
})

import { manageIssueEvidence } from '../../../application/commands/issue/manage-issue-evidence.ts'
import {
  readRepositoryOperationScope,
  withRepositoryAccess,
} from '../../../application/queries/repository/read-operation-scope.ts'
import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import {
  manageRepository,
  prepareRepositoryRemoval,
} from '../../../application/commands/repository/manage-repository.ts'
import { authorizeRepositoryTransfer } from '../../../application/commands/repository/transfer-repository.ts'
import { listRepositories } from '../../../application/queries/repository/list-repositories.ts'
import type { RepositoryManagement } from '../../../application/ports/out/repository/manage-repository.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createRepositoryForActor } from '../../../application/commands/repository/create-repository.ts'
import type { RepositoryCreationPort } from '../../../application/ports/out/repository/create-repository.ts'

void test('creation use case submits complete initial facts only after owner authorization', async () => {
  let reads = 0,
    writes = 0
  const facts = { id: 'repo', at: 100 }
  const port: RepositoryCreationPort = {
    owner: (subject, id) =>
      Promise.try(() => {
        reads++
        return subject === 'actor' && id === 'organization:o'
          ? { owner: { id, kind: 'Organization' }, version: 7 }
          : undefined
      }),
    create: (creation, subject, version, intent) =>
      Promise.try(() => {
        writes++
        assert.equal(subject, 'actor')
        assert.equal(version, 7)
        assert.equal(intent, 'intent')
        assert.deepEqual(creation.repository, {
          id: 'repo',
          name: 'Repo',
          owner: { id: 'organization:o', kind: 'Organization' },
        })
        assert.equal(creation.version.repositoryId, 'repo')
        assert.deepEqual(creation.version.commits, [])
        assert.deepEqual(creation.version.branches, [
          {
            repositoryId: 'repo',
            rootRepositoryId: 'repo',
            name: 'main',
            headCommitId: null,
            createdBy: 'actor',
            createdAt: 100,
          },
        ])
        return { id: 'repo', name: 'Repo' }
      }),
  }
  const input = { ownerId: 'organization:o', name: ' Repo ', requestId: 'intent' }
  assert.deepEqual(await createRepositoryForActor('actor', { ...input, name: ' ' }, port, facts), {
    status: 'invalid',
  })
  assert.equal(reads, 0)
  assert.deepEqual(await createRepositoryForActor('other', input, port, facts), {
    status: 'forbidden',
  })
  assert.equal(writes, 0)
  assert.deepEqual(await createRepositoryForActor('actor', input, port, facts), {
    status: 'ok',
    repository: { id: 'repo', name: 'Repo' },
  })
  assert.equal(writes, 1)
})

void test('lifecycle and metadata check separate authority and preserve both versions', async () => {
  const target = { id: 'repo', organizationId: 'organization:o', expectedVersion: 8 }
  const reject = () => assert.fail('unexpected persistence access')
  const ports = {
    isOrganizationId: (value: unknown) => value === target.organizationId,
    resolveOwner: () => Promise.resolve(undefined),
    store: reject,
  }
  assert.deepEqual(
    await manageRepository('actor', { action: 'rename', name: '  ', target }, ports),
    { status: 'invalid' },
  )
  assert.deepEqual(await manageRepository('actor', { action: 'delete', target }, ports), {
    status: 'forbidden',
  })
  const store: RepositoryManagement = {
    actorAccess: () =>
      Promise.resolve({
        ownerId: target.organizationId,
        ownerVersion: 3,
        maintainRole: true,
        archived: false,
      }),
    setAddress: reject,
    remove: reject,
    setArchived: reject,
    setDescription: (...args) => {
      assert.deepEqual(args, [target.organizationId, target.id, 'about', 3, 'actor', 8])
      return Promise.resolve(true)
    },
    rename: (...args) => {
      assert.deepEqual(args, [target.organizationId, target.id, 'New', 3, 8])
      return Promise.resolve(false)
    },
  }
  const withStore = { ...ports, store: () => store }
  assert.deepEqual(
    await manageRepository(
      'actor',
      { action: 'set-description', description: 'about', target },
      withStore,
    ),
    { status: 'ok' },
  )
  const rename = { action: 'rename', name: ' New ', target } as const
  assert.deepEqual(await manageRepository('actor', rename, withStore), { status: 'forbidden' })
  assert.deepEqual(
    await manageRepository('actor', rename, {
      ...withStore,
      resolveOwner: () => Promise.resolve({ id: target.organizationId, version: 3 }),
    }),
    { status: 'conflict' },
  )
})

void test('direct collaborators may list grants but cannot create or transfer without both owners', async () => {
  const input = { ownerId: 'organization:o', subject: 'actor' }
  const repositories = [{ id: 'repo', name: 'Demo' }]
  const ports = {
    access: () => Promise.resolve(undefined),
    list: () => Promise.resolve(repositories),
  }
  assert.deepEqual(await listRepositories('actor', input, ports), {
    status: 'ok',
    canCreate: false,
    repositories,
  })
  assert.deepEqual(
    await listRepositories('other', input, {
      ...ports,
      access: () => assert.fail('unexpected access'),
    }),
    { status: 'forbidden' },
  )
  assert.deepEqual(
    await listRepositories('actor', input, { ...ports, list: () => Promise.resolve([]) }),
    { status: 'forbidden' },
  )
  const intent = {
    subject: 'actor',
    repositoryId: 'repo',
    sourceOwnerId: 'actor',
    destinationOwnerId: input.ownerId,
    requestId: 'request',
  }
  const owners: Array<string | undefined> = []
  const result = await authorizeRepositoryTransfer(
    'actor',
    intent,
    (subject, id) => {
      owners.push(id)
      return Promise.resolve(id ? undefined : { id: subject })
    },
    () => assert.fail('unauthorized transfer'),
  )
  assert.deepEqual(owners, [undefined, input.ownerId])
  assert.deepEqual(result, { status: 'forbidden' })
})

void test('deletion stops on retained evidence and stages removals in the same attempt', async () => {
  const scope: TransactionScope = { [transactionScopeBrand]: true }
  const events: Array<string> = []
  const record = (name: string) => (attempt: TransactionScope, id: string) => {
    assert.equal(attempt, scope)
    assert.equal(id, 'repo')
    events.push(name)
  }
  const retention =
    (name: string, retained = false) =>
    (attempt: TransactionScope, id: string) => {
      record(name)(attempt, id)
      return Promise.resolve(retained)
    }
  const prepare = (name: string) => (attempt: TransactionScope, id: string) => {
    record(name)(attempt, id)
    return Promise.resolve(() => {
      events.push('remove ' + name)
    })
  }
  const ports = {
    hasRepositoryFiles: retention('files'),
    hasRepositoryAnnouncements: retention('announcements'),
    repositoryHasFinancialFacts: retention('finance'),
    prepareRepositorySubscriptionRemoval: prepare('subscriptions'),
    prepareProjectRepositoryUnlink: prepare('project'),
  }
  assert.equal(
    await prepareRepositoryRemoval(scope, 'repo', {
      ...ports,
      hasRepositoryAnnouncements: retention('announcements', true),
    }),
    undefined,
  )
  assert.deepEqual(events, ['files', 'announcements'])
  events.length = 0
  const apply = await prepareRepositoryRemoval(scope, 'repo', ports)
  assert.deepEqual(events, ['files', 'announcements', 'finance', 'subscriptions', 'project'])
  assert.ok(apply)
  apply()
  assert.deepEqual(events.slice(-2), ['remove project', 'remove subscriptions'])
})

void test('scoped operations check the actor before reading and never bind rejected storage', async () => {
  const intent = { subject: 'actor', repositoryId: 'repo' }
  const unexpected = () => assert.fail('unexpected source access')
  assert.deepEqual(
    await withRepositoryAccess(
      readRepositoryOperationScope('other', intent, unexpected),
      unexpected,
    ),
    { status: 'forbidden' },
  )
  assert.deepEqual(
    await withRepositoryAccess(
      readRepositoryOperationScope('actor', intent, () => Promise.resolve(undefined)),
      unexpected,
    ),
    { status: 'not-found' },
  )
  const facts = {
    ownerId: 'org',
    ownerVersion: 3,
    ownerGeneration: 2,
    canManage: false,
    canMaintain: false,
    archived: true,
  }
  const pending = readRepositoryOperationScope('actor', intent, (actor, id) => {
    assert.equal(actor, intent.subject)
    assert.equal(id, intent.repositoryId)
    return Promise.resolve(facts)
  })
  const result = await withRepositoryAccess(pending, (access) => Promise.resolve(access))
  assert.deepEqual(result, {
    status: 'ok',
    scope: { ...intent, ownerId: 'org', ownerVersion: 3, ownerGeneration: 2 },
    canManage: false,
    canMaintain: false,
    archived: true,
  })
})

void test('only the four reference fields reach the scoped evidence writer', async () => {
  const ref = { action: 'link', issueId: 'issue', fileId: 'file', revisionId: 'revision' } as const
  const intent = { ...ref, subject: 'actor', repositoryId: 'repo' }
  assert.deepEqual(
    await manageIssueEvidence(intent, false, () => assert.fail('unauthorized write')),
    { status: 'forbidden' },
  )
  assert.deepEqual(
    await manageIssueEvidence(intent, true, (input) => {
      assert.deepEqual(input, ref)
      return Promise.resolve(false)
    }),
    { status: 'conflict' },
  )
})

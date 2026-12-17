import { suggestSteps } from '../../../application/queries/version-control/suggest-steps.ts'
import {
  candidates,
  contract as stepContract,
} from '../../../contracts/operations/version-control/suggest-steps.contract.ts'
import { draftLabelCopies, readBlocks } from '../../../domain/commits/blocks.ts'
import { firestoreIssues } from '../../../../../bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreClassifications } from '../../../../../bootstrap/dependencies/repository/firestore/classifications.server.ts'
import { firestoreEventBus } from '../../../../../infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { repositoryEventSubscribers } from '../../../../../bootstrap/events/repository-event-bus.server.ts'
import { createRepository } from '../../../domain/repository/repository.ts'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import test from 'node:test'
import * as v from 'valibot'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreVersionControl } from '../../../../../bootstrap/dependencies/repository/firestore/version-control.server.ts'
import { firestoreRepositories } from '../../../../../bootstrap/dependencies/repository/firestore/repository.server.ts'
import { manageVersionControl } from '../../../application/commands/version-control/manage-version-control.ts'
import { projectVersionResource } from '../../../application/queries/version-control/read-version-resource.ts'
import { readVersionControl } from '../../../application/queries/version-control/read-version-control.ts'
import { contract as writeContract } from '../../../contracts/operations/version-control/manage-version-control.contract.ts'
import { contract as readContract } from '../../../contracts/operations/version-control/read-version-control.contract.ts'
import type {
  VersionCommand,
  VersionScope,
} from '../../../application/ports/out/version-control/store.ts'

/** The same parsed contract, application and native transaction used by RPC; no production credentials. */
function fixture(t: Parameters<typeof firestoreTest>[0]) {
  const db = firestoreTest(t)
  const owner = 'owner'
  const repositoryId = randomUUID()
  const scope: VersionScope = { subject: owner, ownerId: owner, repositoryId }
  const root = db.doc('repositories/' + repositoryId)
  const seed = Promise.all([
    root.set({ ownerId: owner, name: 'root', nameKey: 'root', archived: false }),
    db.doc('users/' + owner).set({ displayName: owner }),
  ])
  async function send(input: VersionCommand, actor = input.subject) {
    const parsed = v.parse(writeContract.input, input)
    return v.parse(
      writeContract.output,
      await manageVersionControl(
        actor,
        parsed,
        firestoreVersionControl(db, { ...parsed, subject: actor }, parsed.requestId),
        {
          id: randomUUID(),
          at: Date.now(),
          fingerprint: createHash('sha256').update(JSON.stringify(parsed)).digest('hex'),
        },
      ),
    )
  }
  type Intent = VersionCommand extends infer T
    ? T extends VersionCommand
      ? Omit<T, keyof VersionScope | 'requestId'>
      : never
    : never
  function command(intent: Intent, target = scope): VersionCommand {
    return { ...target, ...intent, requestId: randomUUID() }
  }
  async function view(target = scope) {
    return v.parse(
      readContract.output,
      await readVersionControl(target.subject, target, firestoreVersionControl(db, target)),
    )
  }
  async function read(target = scope) {
    const result = await view(target)
    assert.equal(result.status, 'ok')
    return result
  }
  return { db, root, scope, seed, send, command, view, read }
}

void test('new repository atomically creates one unborn main; concurrent first pushes retain exactly one root', async (t) => {
  const db = firestoreTest(t)
  const subject = 'owner'
  const owner = { id: 'organization:org', kind: 'Organization' } as const
  await db
    .doc('accounts/' + owner.id)
    .set({ version: 1, members: [subject], directOwners: [subject] })
  await db.doc('users/' + subject).set({ displayName: subject })
  const store = firestoreRepositories(db)
  const repository = { id: randomUUID(), name: 'New root', owner }
  const plan = createRepository(repository, subject, Date.now())
  const invalid = { ...plan, version: { ...plan.version, branches: [] } }
  assert.equal(await store.create(invalid, subject, 1, 'invalid'), false)
  assert.equal(await db.runTransaction((tx) => store.createInTransaction(tx, invalid, 1)), false)
  assert.equal(await store.create(plan, 'other', 1, 'wrong-actor'), false)
  for (const collection of [
    'repositories',
    'repositoryNames',
    'repositoryVersionControls',
    'repositoryCreationReceipts',
  ])
    assert.equal((await db.collection(collection).get()).size, 0)
  const duplicateId = randomUUID()
  const results = await Promise.all([
    store.create(createRepository(repository, subject, Date.now()), subject, 1),
    store.create(
      createRepository({ ...repository, id: duplicateId }, subject, Date.now()),
      subject,
      1,
    ),
  ])
  assert.equal(results.filter((result) => result === false).length, 1)
  assert.equal(results.filter((result) => result && result.name === repository.name).length, 1)
  const created = results.find((result) => result !== false)!
  assert.ok(created)
  const missingId = created.id === repository.id ? duplicateId : repository.id
  assert.equal((await db.doc('repositories/' + missingId).get()).exists, false)
  const history = db.doc('repositoryVersionControls/' + created.id)
  const unborn = (await history.get()).data()!
  assert.equal(unborn.defaultBranch, 'main')
  assert.equal(unborn.branches.length, 1)
  assert.equal(unborn.branches[0].headCommitId, null)
  assert.deepEqual(unborn.commits, [])
  assert.equal((await db.doc('repositoryVersionControls/' + missingId).get()).exists, false)
  const scope = { subject, ownerId: owner.id, repositoryId: created.id }
  const read = () => readVersionControl(subject, scope, firestoreVersionControl(db, scope))
  const empty = await read()
  assert.equal(empty.status, 'ok')
  assert.equal(empty.defaultBranch, 'main')
  assert.deepEqual(empty.branches, unborn.branches)
  assert.deepEqual(empty.commits, [])
  assert.equal(empty.branches[0].createdBy, subject)
  assert.deepEqual(projectVersionResource(empty, { kind: 'branch', branch: 'main' }), {
    status: 'ok',
    branch: empty.branches[0],
  })
  for (const ref of [undefined, 'main'])
    assert.deepEqual(projectVersionResource(empty, { kind: 'commits', ref }), {
      status: 'ok',
      commits: [],
    })
  assert.deepEqual(projectVersionResource(empty, { kind: 'commits', ref: 'missing' }), {
    status: 'not-found',
  })
  assert.deepEqual(projectVersionResource(empty, { kind: 'commit', ref: 'main' }), {
    status: 'not-found',
  })
  assert.deepEqual(
    projectVersionResource(empty, { kind: 'content', resourceId: 'guide', ref: 'main' }),
    { status: 'not-found' },
  )
  assert.equal(v.parse(readContract.output, empty).status, 'ok')
  async function send(intent: VersionCommand, actor = subject) {
    const parsed = v.parse(writeContract.input, intent)
    return manageVersionControl(
      actor,
      parsed,
      firestoreVersionControl(db, scope, parsed.requestId),
      {
        id: randomUUID(),
        at: Date.now(),
        fingerprint: createHash('sha256').update(JSON.stringify(parsed)).digest('hex'),
      },
    )
  }
  const push = {
    ...scope,
    requestId: randomUUID(),
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: null,
    resourceId: 'guide',
    content: 'first',
    message: 'Write guide',
  } as const
  assert.equal((await send(push, 'other')).status, 'forbidden')
  assert.equal((await send({ ...push, branch: 'other' })).status, 'conflict')
  assert.equal((await send({ ...push, expectedHeadCommitId: randomUUID() })).status, 'conflict')
  assert.equal((await send({ ...push, content: null })).status, 'invalid')
  const absentHead = randomUUID()
  for (const intent of [
    {
      action: 'create-branch',
      sourceBranch: 'main',
      name: 'draft',
      expectedHeadCommitId: absentHead,
    },
    { action: 'fork', branch: 'main', name: 'unborn-copy', expectedHeadCommitId: absentHead },
    {
      action: 'create-pull',
      baseBranch: 'main',
      expectedBaseCommitId: absentHead,
      headRepositoryId: scope.repositoryId,
      headOwnerId: scope.ownerId,
      headBranch: 'main',
      expectedHeadCommitId: absentHead,
      title: 'Unborn',
    },
  ] as const) {
    assert.equal((await send({ ...scope, requestId: randomUUID(), ...intent })).status, 'conflict')
  }
  assert.equal(
    (
      await send({
        ...scope,
        requestId: randomUUID(),
        action: 'create-tag',
        name: 'v0',
        commitId: absentHead,
      })
    ).status,
    'not-found',
  )
  assert.equal(
    (
      await send({
        ...scope,
        requestId: randomUUID(),
        action: 'set-template',
        enabled: true,
        expectedVersion: 0,
      })
    ).status,
    'invalid',
  )
  assert.deepEqual((await history.get()).data(), unborn)
  assert.equal((await db.collection('repositoryVersionReceipts').get()).size, 0)
  const competing = { ...push, requestId: randomUUID(), content: 'second' }
  const outcomes = await Promise.all([send(push), send(competing)])
  assert.deepEqual(outcomes.map((r) => r.status).sort(), ['conflict', 'ok'])
  const index = outcomes.findIndex((r) => r.status === 'ok')
  const winning = [push, competing][index]
  assert.deepEqual(await send(winning), outcomes[index])
  assert.equal((await send({ ...winning, content: 'changed' })).status, 'conflict')
  const initial = await read()
  assert.equal(initial.status, 'ok')
  assert.equal(initial.defaultBranch, 'main')
  assert.equal(initial.branches.length, 1)
  assert.equal(initial.commits.length, 1)
  const [root] = initial.commits
  assert.equal(root.authorId, subject)
  assert.equal(root.parentId, null)
  assert.equal(root.message, winning.message)
  assert.deepEqual(root.snapshot, [
    {
      kind: 'data',
      resourceId: winning.resourceId,
      sourceRepositoryId: created.id,
      revisionId: root.id,
      content: winning.content,
    },
  ])
  assert.deepEqual(initial.branches[0], { ...unborn.branches[0], headCommitId: root.id })
  assert.equal((await history.get()).get('creationOnly'), undefined)
  const initialize = { ...scope, requestId: randomUUID(), action: 'initialize' } as const
  const persisted = (await history.get()).data()
  assert.equal((await send(initialize)).status, 'conflict')
  assert.deepEqual((await history.get()).data(), persisted)
  const fork = {
    ...scope,
    requestId: randomUUID(),
    action: 'fork',
    branch: 'main',
    expectedHeadCommitId: root.id,
    name: 'Fork root',
  } as const
  const result = await send(fork)
  assert.equal(result.status, 'ok')
  assert.equal(await store.remove(owner.id, created.id, 1), false)
  assert.equal(
    (await db.doc('repositoryVersionControls/' + created.id).get()).get('creationOnly'),
    undefined,
  )
  assert.equal((await read()).status, 'ok')
})

void test('initialize, push, branch isolation, concurrent conflicts, pinned PR and idempotent merge', async (t) => {
  const f = fixture(t)
  await f.seed
  // Legacy fixture deliberately lacks a version document; no history is inferred by a query.
  assert.equal((await f.read()).defaultBranch, null)
  const init = f.command({ action: 'initialize' })
  const initialized = await f.send(init)
  assert.equal(initialized.status, 'ok')
  assert.deepEqual(await f.send(init), initialized)
  const base = (await f.read()).branches[0]
  assert.ok(base.headCommitId)
  assert.equal(base.name, 'main')
  const draft = f.command({
    action: 'create-branch',
    name: 'draft',
    sourceBranch: 'main',
    expectedHeadCommitId: base.headCommitId,
  })
  assert.equal((await f.send(draft)).status, 'ok')
  const push = f.command({
    action: 'push',
    branch: 'draft',
    expectedHeadCommitId: base.headCommitId,
    resourceId: 'guide',
    content: 'first',
    message: 'write',
  })
  const first = await f.send(push)
  assert.equal(first.status, 'ok')
  assert.deepEqual(await f.send(push), first)
  assert.equal(
    (
      await f.send({
        ...push,
        action: 'push',
        branch: 'draft',
        expectedHeadCommitId: base.headCommitId,
        resourceId: 'guide',
        content: 'different',
        message: 'write',
      })
    ).status,
    'conflict',
  )
  let state = await f.read()
  assert.equal(state.commits.length, 2)
  assert.equal(state.branches.find((b) => b.name === 'main')?.headCommitId, base.headCommitId)
  const head = state.branches.find((b) => b.name === 'draft')!
  const competing = (content: string) =>
    f.command({
      action: 'push',
      branch: 'draft',
      expectedHeadCommitId: head.headCommitId,
      resourceId: 'guide',
      content,
      message: content,
    })
  const outcomes = await Promise.all([f.send(competing('A')), f.send(competing('B'))])
  assert.deepEqual(outcomes.map((r) => r.status).sort(), ['conflict', 'ok'])
  state = await f.read()
  assert.equal(state.commits.length, 3)
  const current = state.branches.find((b) => b.name === 'draft')!
  assert.ok(current.headCommitId)
  const create = f.command({
    action: 'create-pull',
    title: 'review',
    baseBranch: 'main',
    expectedBaseCommitId: base.headCommitId,
    headRepositoryId: f.scope.repositoryId,
    headOwnerId: f.scope.ownerId,
    headBranch: current.name,
    expectedHeadCommitId: current.headCommitId,
  })
  const opened = await f.send(create)
  assert.equal(opened.status, 'ok')
  assert.deepEqual(await f.send(create), opened)
  assert.equal((await f.read()).pulls[0].mergeable, true)
  const merge = f.command({ action: 'merge-pull', number: 1 })
  const merged = await f.send(merge)
  assert.equal(merged.status, 'ok')
  assert.deepEqual(await f.send(merge), merged)
  state = await f.read()
  assert.equal(state.branches.find((b) => b.name === 'main')?.headCommitId, current.headCommitId)
  assert.equal(state.pulls[0].request.state, 'merged')
  assert.equal(state.commits.length, 3)
  assert.equal((await f.send(f.command({ action: 'merge-pull', number: 1 }))).status, 'conflict')
  assert.equal(
    await firestoreRepositories(f.db).remove(f.scope.ownerId, f.scope.repositoryId),
    false,
  )
})

void test('fork creates private independently retained history, cross-owner PR is source-authorized and rechecks transfers', async (t) => {
  const f = fixture(t)
  await f.seed
  const init = await f.send(f.command({ action: 'initialize' }))
  assert.equal(init.status, 'ok')
  const base = (await f.read()).branches[0]
  assert.ok(base.headCommitId)
  // A repository under an organization may be forked to the organization's current Owner's personal account.
  await f.root.update({ ownerId: 'organization:org', ownerGeneration: 1 })
  await f.db.doc('accounts/organization:org').set({
    version: 1,
    members: ['owner', 'maintainer', 'reader'],
    directOwners: ['owner', 'maintainer'],
  })
  const org = { ...f.scope, ownerId: 'organization:org' }
  const reader = { ...org, subject: 'reader' }
  const fork = f.command(
    { action: 'fork', name: 'copy', branch: 'main', expectedHeadCommitId: base.headCommitId },
    org,
  )
  assert.equal((await f.send({ ...fork, subject: reader.subject })).status, 'forbidden')
  const created = await f.send(fork)
  assert.equal(created.status, 'ok')
  assert.ok(created.repositoryId)
  assert.deepEqual(await f.send(fork), created)
  const child = { subject: 'owner', ownerId: 'owner', repositoryId: created.repositoryId }
  const forkRepo = f.db.doc('repositories/' + child.repositoryId)
  assert.equal((await forkRepo.get()).get('ownerId'), 'owner')
  assert.equal((await forkRepo.get()).get('visibility'), undefined)
  assert.deepEqual(
    (await f.read(org)).forks.map((r) => r.repositoryId),
    [child.repositoryId],
  )
  const summary = (await f.read(org)).forks[0]
  const forkState = await f.db.doc('repositoryVersionControls/' + child.repositoryId).get()
  assert.equal(summary.createdAt, forkState.get('fork.createdAt'))
  assert.equal(summary.updatedAt, forkState.updateTime!.toMillis())
  assert.equal((await f.read(reader)).forks.length, 0)
  assert.equal((await f.view({ ...child, subject: 'reader' })).status, 'not-found')
  const changed = await f.send(
    f.command(
      {
        action: 'push',
        branch: 'main',
        expectedHeadCommitId: base.headCommitId,
        resourceId: 'data',
        content: 'approved copy',
        message: 'fork change',
      },
      child,
    ),
  )
  assert.equal(changed.status, 'ok')
  const head = (await f.read(child)).branches[0]
  assert.ok(head.headCommitId)
  assert.equal((await f.read(org)).branches[0].headCommitId, base.headCommitId)
  const propose = f.command(
    {
      action: 'create-pull',
      title: 'accept',
      baseBranch: 'main',
      expectedBaseCommitId: base.headCommitId,
      headRepositoryId: child.repositoryId,
      headOwnerId: child.ownerId,
      headBranch: 'main',
      expectedHeadCommitId: head.headCommitId,
    },
    org,
  )
  assert.equal((await f.send(propose)).status, 'ok')
  assert.equal((await f.read(reader)).pulls.length, 0)
  const maintainer = { ...org, subject: 'maintainer' }
  assert.equal(
    (await f.send(f.command({ action: 'merge-pull', number: 1 }, maintainer))).status,
    'forbidden',
  )
  await forkRepo.update({ directRoles: [{ uid: 'maintainer', role: 'read' }] })
  assert.equal((await f.read(maintainer)).pulls[0].mergeable, true)
  assert.equal(
    (await f.send(f.command({ action: 'merge-pull', number: 1 }, maintainer))).status,
    'ok',
  )
  await forkRepo.update({ ownerId: 'another-owner', ownerGeneration: 1, directRoles: [] })
  const after = await f.read(org)
  assert.equal(after.branches[0].headCommitId, head.headCommitId)
  assert.ok(
    after.commits.some(
      (c) =>
        c.id === head.headCommitId &&
        c.snapshot.some((e) => e.kind === 'data' && e.content === 'approved copy'),
    ),
  )
  assert.equal(after.pulls.length, 0)
  assert.equal((await f.view(child)).status, 'not-found')
  await f.root.update({ archived: true })
  assert.equal(
    (
      await f.send(
        f.command(
          {
            action: 'push',
            branch: 'main',
            expectedHeadCommitId: head.headCommitId,
            resourceId: 'data',
            content: 'no',
            message: 'no',
          },
          org,
        ),
      )
    ).status,
    'forbidden',
  )
  assert.equal((await f.read(org)).canWrite, false)
})

void test('stale source or target heads cannot merge; close is atomic and does not move heads', async (t) => {
  const f = fixture(t)
  await f.seed
  assert.equal((await f.send(f.command({ action: 'initialize' }))).status, 'ok')
  const base = (await f.read()).branches[0]
  assert.ok(base.headCommitId)
  await f.send(
    f.command({
      action: 'create-branch',
      name: 'draft',
      sourceBranch: 'main',
      expectedHeadCommitId: base.headCommitId,
    }),
  )
  await f.send(
    f.command({
      action: 'push',
      branch: 'draft',
      expectedHeadCommitId: base.headCommitId,
      resourceId: 'doc',
      content: 'draft',
      message: 'draft',
    }),
  )
  const head = (await f.read()).branches.find((b) => b.name === 'draft')!
  assert.ok(head.headCommitId)
  const pull = f.command({
    action: 'create-pull',
    title: 'stale',
    baseBranch: 'main',
    expectedBaseCommitId: base.headCommitId,
    headRepositoryId: f.scope.repositoryId,
    headOwnerId: f.scope.ownerId,
    headBranch: 'draft',
    expectedHeadCommitId: head.headCommitId,
  })
  await f.send(pull)
  const advanced = await f.send(
    f.command({
      action: 'push',
      branch: 'main',
      expectedHeadCommitId: base.headCommitId,
      resourceId: 'doc',
      content: 'main',
      message: 'main',
    }),
  )
  assert.equal(advanced.status, 'ok')
  assert.equal((await f.read()).pulls[0].mergeable, false)
  assert.equal((await f.send(f.command({ action: 'merge-pull', number: 1 }))).status, 'conflict')
  const close = f.command({ action: 'close-pull', number: 1 })
  assert.equal((await f.send(close)).status, 'ok')
  assert.equal((await f.send(close)).status, 'ok')
  const state = await f.read()
  assert.equal(state.pulls[0].request.state, 'closed')
  assert.equal(state.branches.find((b) => b.name === 'main')?.headCommitId, advanced.commitId)
  assert.equal(state.branches.find((b) => b.name === 'draft')?.headCommitId, head.headCommitId)
  assert.equal((await f.send(f.command({ action: 'initialize' }), 'other')).status, 'forbidden')
  assert.throws(() => v.parse(writeContract.input, { ...pull, actorId: 'untrusted' }))
})

void test('deletion preserves history and capacity rejects without mutating HEAD or issuing a receipt', async (t) => {
  const f = fixture(t)
  await f.seed
  assert.equal((await f.send(f.command({ action: 'initialize' }))).status, 'ok')
  let head = (await f.read()).branches[0].headCommitId
  for (let i = 0; i < 12; i++) {
    const result = await f.send(
      f.command({
        action: 'push',
        branch: 'main',
        expectedHeadCommitId: head,
        resourceId: 'doc-' + i,
        content: 'retained',
        message: 'add ' + i,
      }),
    )
    assert.equal(result.status, 'ok')
    assert.ok(result.commitId)
    head = result.commitId
  }
  const before = await f.read()
  const overflow = f.command({
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: head,
    resourceId: 'overflow',
    content: 'rejected',
    message: 'over limit',
  })
  assert.equal((await f.send(overflow)).status, 'limit')
  assert.deepEqual({ ...(await f.read()), observedAt: before.observedAt }, before)
  const deleted = await f.send(
    f.command({
      action: 'push',
      branch: 'main',
      expectedHeadCommitId: head,
      resourceId: 'doc-0',
      content: null,
      message: 'delete',
    }),
  )
  assert.equal(deleted.status, 'ok')
  const after = await f.read()
  assert.equal(after.commits.find((c) => c.id === deleted.commitId)?.snapshot.length, 11)
  assert.equal(after.commits.find((c) => c.id === head)?.snapshot.length, 12)
  // A failed intent did not reserve its request ID.
  assert.equal(
    (
      await f.send({
        ...overflow,
        action: 'push',
        branch: 'main',
        resourceId: 'overflow',
        content: 'rejected',
        message: 'over limit',
        expectedHeadCommitId: deleted.commitId!,
      })
    ).status,
    'ok',
  )
})

void test('branch lifecycle, tags, protected reviews, multi-parent merge and template preserve actual history', async (t) => {
  const f = fixture(t)
  await f.seed
  const send = async (intent: Parameters<typeof f.command>[0], scope = f.scope) =>
    f.send(f.command(intent, scope))
  assert.equal(
    (await send({ action: 'set-topics', topics: ['Business', 'data'], expectedVersion: 0 })).status,
    'ok',
  )
  assert.deepEqual((await f.read()).metadata.topics, ['business', 'data'])
  assert.equal(
    (
      await send({
        action: 'set-properties',
        properties: [{ name: 'stage', value: 'planning' }],
        expectedVersion: 1,
      })
    ).status,
    'ok',
  )
  assert.equal((await send({ action: 'initialize' })).status, 'ok')
  const root = (await f.read()).branches[0].headCommitId
  assert.ok(root)
  assert.equal(
    (await send({ action: 'delete-branch', branch: 'main', expectedHeadCommitId: root })).status,
    'conflict',
  )
  assert.equal(
    (
      await send({
        action: 'create-branch',
        name: 'draft',
        sourceBranch: 'main',
        expectedHeadCommitId: root,
      })
    ).status,
    'ok',
  )
  const a = await send({
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: root,
    resourceId: 'a',
    content: 'base change',
    message: 'A',
  })
  const d = await send({
    action: 'push',
    branch: 'draft',
    expectedHeadCommitId: root,
    resourceId: 'b',
    content: 'head change',
    message: 'B',
  })
  assert.equal(a.status, 'ok')
  assert.equal(d.status, 'ok')
  const main = a.commitId!,
    head = d.commitId!
  assert.equal(
    (
      await send({
        action: 'protect-branch',
        branch: 'main',
        expectedHeadCommitId: main,
        protected: true,
      })
    ).status,
    'ok',
  )
  assert.equal(
    (
      await send({
        action: 'push',
        branch: 'main',
        expectedHeadCommitId: main,
        resourceId: 'c',
        content: 'blocked',
        message: 'blocked',
      })
    ).status,
    'forbidden',
  )
  assert.equal(
    (
      await send({
        action: 'create-pull',
        title: 'Merge documents',
        baseBranch: 'main',
        expectedBaseCommitId: main,
        headRepositoryId: f.scope.repositoryId,
        headOwnerId: f.scope.ownerId,
        headBranch: 'draft',
        expectedHeadCommitId: head,
        draft: true,
      })
    ).status,
    'ok',
  )
  assert.equal((await send({ action: 'merge-pull', number: 1 })).status, 'forbidden')
  assert.equal(
    (
      await send({
        action: 'update-pull',
        number: 1,
        expectedRevision: 1,
        title: 'Merge documents',
        body: 'review',
        draft: false,
      })
    ).status,
    'ok',
  )
  assert.equal(
    (
      await send({
        action: 'submit-review',
        number: 1,
        expectedRevision: 2,
        verdict: 'approved',
        body: '',
      })
    ).status,
    'conflict',
  )
  await f.root.update({ directRoles: [{ uid: 'reviewer', role: 'write' }] })
  await f.db.doc('users/reviewer').set({ displayName: 'Reviewer' })
  const reviewer = { ...f.scope, subject: 'reviewer' }
  assert.equal(
    (
      await send({
        action: 'request-review',
        number: 1,
        expectedRevision: 2,
        reviewerId: 'reviewer',
      })
    ).status,
    'ok',
  )
  assert.equal(
    (
      await send(
        {
          action: 'submit-review',
          number: 1,
          expectedRevision: 3,
          verdict: 'approved',
          body: 'accepted',
        },
        reviewer,
      )
    ).status,
    'ok',
  )
  assert.equal((await f.read()).pulls[0].mergeable, true)
  await f.root.update({ directRoles: [] })
  assert.equal((await f.read()).pulls[0].mergeable, false)
  assert.equal(
    (await send({ action: 'merge-pull', number: 1, expectedRevision: 4 })).status,
    'forbidden',
  )
  await f.root.update({ directRoles: [{ uid: 'reviewer', role: 'write' }] })
  const merged = await send({ action: 'merge-pull', number: 1, expectedRevision: 4 })
  assert.equal(merged.status, 'ok')
  const after = await f.read(),
    commit = after.commits.find((c) => c.id === merged.commitId)!
  assert.deepEqual(commit.parentIds, [main, head])
  assert.deepEqual(
    commit.snapshot.map((e) => e.resourceId),
    ['a', 'b'],
  )
  assert.equal(after.branches.find((b) => b.name === 'draft')!.headCommitId, head)
  assert.equal((await send({ action: 'create-tag', name: 'v1', commitId: commit.id })).status, 'ok')
  assert.equal(
    (
      await send({
        action: 'rename-branch',
        branch: 'draft',
        name: 'next',
        expectedHeadCommitId: head,
      })
    ).status,
    'ok',
  )
  assert.equal(
    (
      await send({
        action: 'create-branch',
        name: 'draft',
        sourceBranch: 'main',
        expectedHeadCommitId: commit.id,
      })
    ).status,
    'conflict',
  )
  assert.equal(
    (await send({ action: 'delete-branch', branch: 'next', expectedHeadCommitId: head })).status,
    'ok',
  )
  assert.equal((await f.read()).commits.length, 4)
  assert.equal(
    (await send({ action: 'set-template', enabled: true, expectedVersion: 2 })).status,
    'ok',
  )
  const generated = await send({
    action: 'generate-template',
    name: 'independent',
    expectedVersion: 3,
    expectedHeadCommitId: commit.id,
  })
  assert.equal(generated.status, 'ok')
  assert.ok(generated.repositoryId)
  const copied = await f.read({ ...f.scope, repositoryId: generated.repositoryId })
  assert.equal(copied.commits.length, 1)
  assert.equal(copied.commits[0].parentId, null)
  assert.equal(copied.commits[0].rootRepositoryId, generated.repositoryId)
  assert.equal(copied.commits[0].snapshot.length, 2)
  assert.equal(copied.upstream, undefined)
  assert.equal(
    (await send({ action: 'delete-tag', name: 'v1', expectedCommitId: commit.id })).status,
    'ok',
  )
  assert.equal((await f.read()).tags.length, 0)
})

void test('fork sync accepts authorized fast-forward only and replays one receipt', async (t) => {
  const f = fixture(t)
  await f.seed
  const initial = await f.send(f.command({ action: 'initialize' }))
  assert.equal(initial.status, 'ok')
  assert.ok(initial.commitId)
  const fork = await f.send(
    f.command({
      action: 'fork',
      branch: 'main',
      expectedHeadCommitId: initial.commitId,
      name: 'sync-copy',
    }),
  )
  assert.equal(fork.status, 'ok')
  assert.ok(fork.repositoryId)
  const child = { ...f.scope, repositoryId: fork.repositoryId }
  const updated = await f.send(
    f.command({
      action: 'push',
      branch: 'main',
      expectedHeadCommitId: initial.commitId,
      resourceId: 'data',
      message: 'upstream',
      content: 'new',
    }),
  )
  assert.equal(updated.status, 'ok')
  assert.ok(updated.commitId)
  const sync = f.command(
    {
      action: 'sync-fork',
      branch: 'main',
      expectedHeadCommitId: initial.commitId,
      upstreamBranch: 'main',
      expectedUpstreamHeadCommitId: updated.commitId,
    },
    child,
  )
  const result = await f.send(sync)
  assert.equal(result.status, 'ok')
  assert.deepEqual(await f.send(sync), result)
  assert.equal((await f.read(child)).branches[0].headCommitId, updated.commitId)
  assert.equal((await f.read()).branches[0].headCommitId, updated.commitId)
  const own = await f.send(
    f.command(
      {
        action: 'push',
        branch: 'main',
        expectedHeadCommitId: updated.commitId,
        resourceId: 'data',
        message: 'child',
        content: 'child',
      },
      child,
    ),
  )
  assert.equal(own.status, 'ok')
  assert.ok(own.commitId)
  const next = await f.send(
    f.command({
      action: 'push',
      branch: 'main',
      expectedHeadCommitId: updated.commitId,
      resourceId: 'data',
      message: 'parent',
      content: 'parent',
    }),
  )
  assert.equal(next.status, 'ok')
  assert.ok(next.commitId)
  assert.equal(
    (
      await f.send(
        f.command(
          {
            action: 'sync-fork',
            branch: 'main',
            expectedHeadCommitId: own.commitId,
            upstreamBranch: 'main',
            expectedUpstreamHeadCommitId: next.commitId,
          },
          child,
        ),
      )
    ).status,
    'conflict',
  )
  await f.root.update({
    ownerId: 'new-owner',
    ownerGeneration: 1,
    directRoles: [{ uid: f.scope.subject, role: 'read' }],
  })
  assert.equal(
    (
      await f.send(
        f.command(
          {
            action: 'sync-fork',
            branch: 'main',
            expectedHeadCommitId: own.commitId,
            upstreamBranch: 'main',
            expectedUpstreamHeadCommitId: next.commitId,
          },
          child,
        ),
      )
    ).status,
    'forbidden',
  )
})

void test('update pull source branch integrates base history atomically and rejects stale revision', async (t) => {
  const f = fixture(t)
  await f.seed
  const init = await f.send(f.command({ action: 'initialize' }))
  assert.equal(init.status, 'ok')
  assert.ok(init.commitId)
  const send = async (intent: Parameters<typeof f.command>[0]) => f.send(f.command(intent))
  assert.equal(
    (
      await send({
        action: 'create-branch',
        name: 'draft',
        sourceBranch: 'main',
        expectedHeadCommitId: init.commitId,
      })
    ).status,
    'ok',
  )
  const draft = await send({
    action: 'push',
    branch: 'draft',
    expectedHeadCommitId: init.commitId,
    resourceId: 'draft',
    message: 'draft',
    content: 'draft',
  })
  assert.equal(draft.status, 'ok')
  assert.ok(draft.commitId)
  const base = await send({
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: init.commitId,
    resourceId: 'base',
    message: 'base',
    content: 'base',
  })
  assert.equal(base.status, 'ok')
  assert.ok(base.commitId)
  const pr = await send({
    action: 'create-pull',
    baseBranch: 'main',
    expectedBaseCommitId: base.commitId,
    headRepositoryId: f.scope.repositoryId,
    headOwnerId: f.scope.ownerId,
    headBranch: 'draft',
    expectedHeadCommitId: draft.commitId,
    title: 'merge',
  })
  assert.equal(pr.status, 'ok')
  assert.ok(pr.number)
  const update = f.command({
    action: 'update-pull-branch',
    number: pr.number,
    expectedRevision: 1,
    expectedBaseCommitId: base.commitId,
    expectedHeadCommitId: draft.commitId,
  })
  const result = await f.send(update)
  assert.equal(result.status, 'ok')
  assert.ok(result.commitId)
  assert.deepEqual(await f.send(update), result)
  const view = await f.read()
  assert.equal(view.branches.find((b) => b.name === 'main')!.headCommitId, base.commitId)
  assert.equal(view.branches.find((b) => b.name === 'draft')!.headCommitId, result.commitId)
  const commit = view.commits.find((c) => c.id === result.commitId)!
  assert.deepEqual(commit.parentIds, [draft.commitId, base.commitId])
  assert.equal(commit.snapshot.length, 2)
  assert.equal(view.pulls[0].request.head.headCommitId, result.commitId)
  assert.equal(view.pulls[0].request.revision, 2)
  assert.equal(
    (await send({ action: 'merge-pull', number: pr.number, expectedRevision: 1 })).status,
    'conflict',
  )
  assert.equal(
    (await send({ action: 'merge-pull', number: pr.number, expectedRevision: 2 })).status,
    'ok',
  )
})

void test('default branch and PR review lifecycle commit exactly one version and receipt; stale intents leave both unchanged', async (t) => {
  const f = fixture(t)
  await f.seed
  const send = (intent: Parameters<typeof f.command>[0], scope = f.scope) =>
    f.send(f.command(intent, scope))
  const initial = await send({ action: 'initialize' })
  assert.equal(initial.status, 'ok')
  const base = initial.commitId!
  assert.equal(
    (
      await send({
        action: 'create-branch',
        name: 'topic',
        sourceBranch: 'main',
        expectedHeadCommitId: base,
      })
    ).status,
    'ok',
  )
  const pushed = await send({
    action: 'push',
    branch: 'topic',
    expectedHeadCommitId: base,
    message: 'topic',
    resourceId: 'doc',
    content: 'content',
  })
  assert.equal(pushed.status, 'ok')
  const head = pushed.commitId!
  const state = f.db.doc('repositoryVersionControls/' + f.scope.repositoryId)
  const receipts = f.db.collection('repositoryVersionReceipts')
  async function reject(input: VersionCommand, status: string) {
    const before = (await state.get()).data()
    const count = (await receipts.get()).size
    assert.equal((await f.send(input)).status, status)
    assert.deepEqual((await state.get()).data(), before)
    assert.equal((await receipts.get()).size, count)
  }
  async function accept(input: VersionCommand) {
    const count = (await receipts.get()).size
    const result = await f.send(input)
    assert.equal(result.status, 'ok')
    const after = (await state.get()).data()
    assert.equal((await receipts.get()).size, count + 1)
    assert.deepEqual(await f.send(input), result)
    assert.deepEqual((await state.get()).data(), after)
    assert.equal((await receipts.get()).size, count + 1)
  }
  await reject(
    f.command({ action: 'set-default-branch', branch: 'topic', expectedHeadCommitId: base }),
    'conflict',
  )
  await accept(
    f.command({ action: 'set-default-branch', branch: 'topic', expectedHeadCommitId: head }),
  )
  assert.equal((await f.read()).defaultBranch, 'topic')
  await accept(
    f.command({ action: 'set-default-branch', branch: 'main', expectedHeadCommitId: base }),
  )
  assert.equal((await f.read()).defaultBranch, 'main')
  await f.root.update({ directRoles: [{ uid: 'reviewer', role: 'write' }] })
  await f.db.doc('users/reviewer').set({ displayName: 'Reviewer' })
  const reviewer = { ...f.scope, subject: 'reviewer' }
  await accept(
    f.command({
      action: 'create-pull',
      title: 'Review',
      baseBranch: 'main',
      expectedBaseCommitId: base,
      headRepositoryId: f.scope.repositoryId,
      headOwnerId: f.scope.ownerId,
      headBranch: 'topic',
      expectedHeadCommitId: head,
    }),
  )
  await accept(
    f.command({ action: 'request-review', number: 1, expectedRevision: 1, reviewerId: 'reviewer' }),
  )
  await reject(
    f.command({
      action: 'remove-review-request',
      number: 1,
      expectedRevision: 1,
      reviewerId: 'reviewer',
    }),
    'conflict',
  )
  await accept(
    f.command({
      action: 'remove-review-request',
      number: 1,
      expectedRevision: 2,
      reviewerId: 'reviewer',
    }),
  )
  assert.deepEqual((await f.read()).pulls[0].request.requestedReviewers, [])
  await reject(
    f.command({
      action: 'comment-pull',
      number: 1,
      expectedRevision: 3,
      body: 'wrong document',
      resourceId: 'missing',
    }),
    'invalid',
  )
  await accept(
    f.command({
      action: 'comment-pull',
      number: 1,
      expectedRevision: 3,
      body: 'Review this',
      resourceId: 'doc',
    }),
  )
  assert.equal((await f.read()).pulls[0].request.comments?.length, 1)
  await accept(
    f.command(
      {
        action: 'submit-review',
        number: 1,
        expectedRevision: 4,
        verdict: 'approved',
        body: 'approved',
      },
      reviewer,
    ),
  )
  const review = (await f.read()).pulls[0].request.reviews![0]
  await reject(
    f.command(
      { action: 'dismiss-review', number: 1, expectedRevision: 5, reviewId: review.id },
      reviewer,
    ),
    'forbidden',
  )
  await accept(
    f.command({ action: 'dismiss-review', number: 1, expectedRevision: 5, reviewId: review.id }),
  )
  assert.equal(typeof (await f.read()).pulls[0].request.reviews![0].dismissedAt, 'number')
  await accept(f.command({ action: 'close-pull', number: 1, expectedRevision: 6 }))
  const closed = (await f.read()).pulls[0].request
  assert.equal(closed.state, 'closed')
  const revision = closed.revision ?? 1
  await reject(
    f.command({
      action: 'reopen-pull',
      number: 1,
      expectedRevision: revision,
      expectedBaseCommitId: base,
      expectedHeadCommitId: base,
    }),
    'conflict',
  )
  await accept(
    f.command({
      action: 'reopen-pull',
      number: 1,
      expectedRevision: revision,
      expectedBaseCommitId: base,
      expectedHeadCommitId: head,
    }),
  )
  const reopened = (await f.read()).pulls[0].request
  assert.equal(reopened.state, 'open')
  assert.equal(reopened.closedHistory?.length, 1)
  assert.equal(reopened.comments?.length, 1)
  const next = await send({
    action: 'push',
    branch: 'topic',
    expectedHeadCommitId: head,
    resourceId: 'doc',
    content: 'updated',
    message: 'update',
  })
  assert.equal(next.status, 'ok')
  await reject(
    f.command({
      action: 'refresh-pull',
      number: 1,
      expectedRevision: reopened.revision!,
      expectedBaseCommitId: base,
      expectedHeadCommitId: head,
    }),
    'conflict',
  )
  await accept(
    f.command({
      action: 'refresh-pull',
      number: 1,
      expectedRevision: reopened.revision!,
      expectedBaseCommitId: base,
      expectedHeadCommitId: next.commitId!,
    }),
  )
  const refreshed = (await f.read()).pulls[0].request
  assert.equal(refreshed.head.headCommitId, next.commitId)
  assert.equal(refreshed.comments?.length, 1)
  assert.equal(refreshed.reviews?.length, 1)
})

void test('explicit initialization of a newly created root keeps main identity; untouched unborn branch is deletable', async (t) => {
  const f = fixture(t)
  await f.seed
  const store = firestoreRepositories(f.db)
  const owner = { kind: 'User', id: f.scope.subject } as const
  const target = { ...f.scope, repositoryId: randomUUID() }
  assert.ok(
    await store.create(
      createRepository({ id: target.repositoryId, name: 'new', owner }, owner.id, Date.now()),
      owner.id,
    ),
  )
  const before = await f.read(target)
  assert.equal(before.branches.length, 1)
  assert.equal(before.branches[0].headCommitId, null)
  assert.deepEqual(before.commits, [])
  const request = f.command({ action: 'initialize' }, target)
  const result = await f.send(request)
  assert.equal(result.status, 'ok')
  assert.deepEqual(await f.send(request), result)
  const after = await f.read(target)
  assert.equal(after.commits.length, 1)
  assert.equal(after.commits[0].parentId, null)
  assert.deepEqual(after.branches[0], { ...before.branches[0], headCommitId: after.commits[0].id })
  assert.equal(await store.remove(owner.id, target.repositoryId), false)
  const emptyId = randomUUID()
  assert.ok(
    await store.create(
      createRepository({ id: emptyId, name: 'empty', owner }, owner.id, Date.now()),
      owner.id,
    ),
  )
  assert.equal(await store.remove(owner.id, emptyId), true)
  assert.equal((await f.db.doc('repositoryVersionControls/' + emptyId).get()).exists, false)
})

void test('structured pushes preserve JSON source, format, permissions and atomic rejection', async (t) => {
  const { db, seed, command, send, read } = fixture(t)
  await seed
  const push = {
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: null,
    resourceId: 'items',
    message: 'items',
    format: 'object',
    content: '[]',
  } as const
  const receipts = db.collection('repositoryVersionReceipts')
  const count = (await receipts.get()).size
  const request = command(push)
  assert.equal((await send(request)).status, 'invalid')
  assert.equal((await receipts.get()).size, count)
  const valid = command({ ...push, format: 'list' })
  assert.equal((await send(valid, 'other')).status, 'forbidden')
  const saved = await send(valid)
  assert.equal(saved.status, 'ok')
  assert.ok(saved.commitId)
  assert.deepEqual(await send(valid), saved)
  const before = await read()
  assert.equal(before.commits.length, 1)
  const edit = { ...push, expectedHeadCommitId: saved.commitId }
  assert.equal((await send(command({ ...edit, content: '{' }))).status, 'invalid')
  assert.equal((await send(command({ ...edit, format: 'list' }))).status, 'invalid')
  assert.equal((await send(command({ ...edit, content: null }))).status, 'invalid')
  assert.equal((await send(command({ ...push, content: '{}' }))).status, 'conflict')
  assert.deepEqual({ ...(await read()), observedAt: before.observedAt }, before)
  assert.equal((await receipts.get()).size, count + 1)
  const source = '[{"quantity": 3,"labels":[null,true,"木"]}]'
  const race = await Promise.all(
    [source, source + ' '].map((content) => send(command({ ...edit, format: 'list', content }))),
  )
  assert.deepEqual(race.map((r) => r.status).sort(), ['conflict', 'ok'])
  const after = await read()
  assert.equal(after.commits.length, 2)
  assert.equal((await receipts.get()).size, count + 2)
  const doc = projectVersionResource(after, { kind: 'content', resourceId: 'items' })
  assert.equal(doc.status, 'ok')
  assert.ok(doc.entry?.kind === 'data')
  assert.equal(doc.entry.format, 'list')
  assert.equal(doc.entry.content, race[0].status === 'ok' ? source : source + ' ')
})

void test('legacy edits preserve a declared format; an explicit conversion keeps past revisions', async (t) => {
  const { seed, command, send, read } = fixture(t)
  await seed
  const base = {
    action: 'push',
    branch: 'main',
    resourceId: 'spec',
    message: 'spec',
    content: '{}',
  } as const
  const initial = await send(command({ ...base, expectedHeadCommitId: null }))
  assert.equal(initial.status, 'ok')
  assert.ok(initial.commitId)
  const object = await send(
    command({ ...base, expectedHeadCommitId: initial.commitId, format: 'object' }),
  )
  assert.equal(object.status, 'ok')
  assert.ok(object.commitId)
  const edit = { ...base, expectedHeadCommitId: object.commitId }
  assert.equal((await send(command({ ...edit, content: '[]' }))).status, 'invalid')
  const source = '{' + ' '.repeat(2046) + '}'
  const next = await send(command({ ...edit, content: source }))
  assert.equal(next.status, 'ok')
  assert.ok(next.commitId)
  const conversion = command({
    ...base,
    expectedHeadCommitId: next.commitId,
    format: 'text',
    content: source,
  })
  const converted = await send(conversion)
  assert.equal(converted.status, 'ok')
  assert.ok(converted.commitId)
  const view = await read()
  const revisions = view.commits.map((c) => c.snapshot[0])
  assert.deepEqual(
    revisions.map((e) => e.kind === 'data' && e.format),
    [undefined, 'object', 'object', undefined],
  )
  const longer = { ...base, content: source + ' ', expectedHeadCommitId: converted.commitId }
  assert.equal((await send(command(longer))).status, 'ok')
  const saved = (await read()).commits.at(-1)?.snapshot[0]
  assert.equal(saved?.kind === 'data' && saved.content, longer.content)
  assert.equal(v.safeParse(writeContract.input, { ...conversion, content: 42 }).success, false)
  assert.equal(v.safeParse(writeContract.input, { ...conversion, format: 'table' }).success, false)
})

void test('block occurrences survive a retry and reordering; rejection leaves no receipt or revision', async (t) => {
  const { db, scope, seed, send, command, read, root } = fixture(t)
  await seed
  const reference = {
    kind: 'file',
    repositoryId: scope.repositoryId,
    fileId: '1'.repeat(64),
    revisionId: '2'.repeat(64),
  }
  const a = { id: 'a', value: reference },
    b = { id: 'b', value: reference }
  const push = {
    action: 'push',
    branch: 'main',
    resourceId: 'brief',
    expectedHeadCommitId: null,
    format: 'blocks',
    message: 'link twice',
    content: JSON.stringify([a, b]),
  } as const
  const receipts = db.collection('repositoryVersionReceipts')
  const count = (await receipts.get()).size
  const create = command(push)
  assert.equal((await send(create, 'other')).status, 'forbidden')
  const saved = await send(create)
  assert.equal(saved.status, 'ok')
  assert.ok(saved.commitId)
  assert.deepEqual(await send(create), saved)
  const edit = { ...push, expectedHeadCommitId: saved.commitId }
  for (const rows of [
    [a, b, a],
    [{ ...a, value: { ...reference, revisionId: '' } }],
    [{ ...a, value: { ...reference, url: 'not a locator' } }],
  ]) {
    assert.equal(
      (await send(command({ ...edit, content: JSON.stringify(rows) }))).status,
      'invalid',
    )
  }
  assert.equal((await read()).commits.length, 1)
  assert.equal((await receipts.get()).size, count + 1)
  const moved = JSON.stringify([b, { id: 'note', value: '核對項次 90' }, a])
  const move = command({ ...edit, content: moved })
  const result = await send(move)
  assert.equal(result.status, 'ok')
  assert.equal((await send(command({ ...edit, content: JSON.stringify([b]) }))).status, 'conflict')
  const doc = projectVersionResource(await read(), { kind: 'content', resourceId: 'brief' })
  assert.equal(doc.status, 'ok')
  assert.ok(doc.entry?.kind === 'data')
  assert.equal(doc.entry.format, 'blocks')
  assert.equal(doc.entry.content, moved)
  await root.update({ archived: true })
  assert.notEqual(
    (
      await send(
        command({ ...edit, expectedHeadCommitId: result.commitId!, content: JSON.stringify([a]) }),
      )
    ).status,
    'ok',
  )
  assert.equal((await receipts.get()).size, count + 2)
})

void test('large version bodies round-trip across chunk boundaries, unchanged snapshots and forks', async (t) => {
  const f = fixture(t)
  await f.seed
  const value = '文🎯'.repeat(160000) + '\n最後一行'
  const content = JSON.stringify([
    { id: 'a', value },
    { id: 'b', value: { kind: 'Future', id: '123', repositoryId: f.scope.repositoryId } },
  ])
  const push = {
    action: 'push',
    expectedHeadCommitId: null,
    branch: 'main',
    message: 'long',
    resourceId: 'brief',
    format: 'blocks',
    content,
  } as const
  const request = f.command(push)
  const first = await f.send(request)
  assert.equal(first.status, 'ok')
  assert.ok(first.commitId)
  assert.deepEqual(await f.send(request), first)
  const bodies = f.db.collection('repositoryVersionBodies')
  const bytes = await bodies.get()
  assert.ok(bytes.size >= 3)
  const other = await f.send(
    f.command({
      ...push,
      resourceId: 'second',
      content: 'text',
      format: 'text',
      expectedHeadCommitId: first.commitId,
    }),
  )
  assert.equal(other.status, 'ok')
  assert.ok(other.commitId)
  assert.deepEqual(
    (await bodies.get()).docs.map((d) => d.updateTime),
    bytes.docs.map((d) => d.updateTime),
  )
  const read = async (scope = f.scope) => {
    const doc = projectVersionResource(await f.read(scope), {
      kind: 'content',
      resourceId: 'brief',
    })
    assert.equal(doc.status, 'ok')
    assert.ok(doc.entry?.kind === 'data')
    assert.equal(doc.entry.content, content)
  }
  await read()
  const fork = await f.send(
    f.command({
      action: 'fork',
      branch: 'main',
      name: 'large-copy',
      expectedHeadCommitId: other.commitId,
    }),
  )
  assert.equal(fork.status, 'ok')
  assert.ok(fork.repositoryId)
  const child = { ...f.scope, repositoryId: fork.repositoryId }
  await read(child)
  const tooBig = await f.send(
    f.command({
      ...push,
      expectedHeadCommitId: other.commitId,
      format: 'text',
      content: '文'.repeat(1100000),
    }),
  )
  assert.equal(tooBig.status, 'limit')
  await read()
  await bytes.docs[0].ref.delete()
  await assert.rejects(f.read(), /Missing history body/)
  await read(child)
})

/** Rehearse a one-way handover with emulator data only. No direct writes to repository history. */
void test('archived item identities, pinned evidence and Issue traces survive a document handover', async (t) => {
  const { db, scope, seed, command, send, read } = fixture(t)
  await seed
  const { repositoryId } = scope
  const hash = (kind: string, id: string) =>
    createHash('sha256')
      .update(JSON.stringify([kind, id]))
      .digest('hex')
  const contractId = 'a'.repeat(64),
    revisionId = 'b'.repeat(64)
  const evidence = { fileId: 'c'.repeat(64), revisionId: 'd'.repeat(64) }
  const archive = db.doc('contracts/' + contractId)
  const revision = db.doc('contractRevisions/' + revisionId)
  const item = {
    id: revisionId + '/2',
    name: '水電',
    unit: '式',
    quantity: '1',
    priceMinor: 7654321,
    currency: 'TWD',
  }
  const baseline = {
    items: [{ ...item, id: contractId }, item],
    evidence: [evidence],
    parties: ['A', 'B'],
    terms: 'private',
  }
  const trace = { itemId: item.id, issueId: 'work' }
  await Promise.all([
    archive.set({ repositoryId, version: 2, revisionId }),
    revision.set({ contractId, version: 2, baseline }),
    archive.collection('issueTraces').doc('pair').set(trace),
    db.doc('issues/work').set({ repositoryId, number: 9 }),
    db.doc('fileRevisions/' + evidence.revisionId).set({ repositoryId, fileId: evidence.fileId }),
  ])
  const rows = await db.runTransaction(
    async (tx) => {
      const current = (await tx.get(archive)).data()!
      assert.equal(current.repositoryId, repositoryId)
      const record = (await tx.get(db.doc('contractRevisions/' + current.revisionId))).data()!
      assert.equal(record.contractId, archive.id)
      assert.equal(record.version, current.version)
      const source = record.baseline as typeof baseline
      const links = new Map<string, Array<{ kind: 'issue'; repositoryId: string; id: string }>>()
      for (const edge of (await tx.get(archive.collection('issueTraces'))).docs) {
        const { itemId, issueId } = edge.data()
        assert.ok(source.items.some((row) => row.id === itemId))
        const issue = (await tx.get(db.doc('issues/' + issueId))).data()!
        assert.equal(issue.repositoryId, repositoryId)
        const refs = links.get(itemId) ?? []
        refs.push({ kind: 'issue', repositoryId, id: String(issue.number) })
        links.set(itemId, refs)
      }
      const files = []
      for (const { fileId, revisionId: inputRevisionId } of source.evidence) {
        const file = (await tx.get(db.doc('fileRevisions/' + inputRevisionId))).data()!
        assert.equal(file.repositoryId, repositoryId)
        assert.equal(file.fileId, fileId)
        files.push({
          id: hash('file', inputRevisionId),
          value: { kind: 'file', repositoryId, id: fileId, revisionId: inputRevisionId },
        })
      }
      return [
        ...files,
        ...source.items.map(({ id, name, unit, quantity }) => ({
          id: hash('item', id),
          value: [name, unit, quantity].join(' · '),
          ...(links.has(id) ? { issues: links.get(id) } : {}),
        })),
      ]
    },
    { readOnly: true },
  )
  const resourceId = 'items-' + contractId
  const create = command({
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: null,
    resourceId,
    format: 'blocks',
    content: JSON.stringify(rows),
    message: 'Import work items',
  })
  assert.equal((await send(create, 'other')).status, 'forbidden')
  const saved = await send(create)
  assert.equal(saved.status, 'ok')
  assert.deepEqual(await send(create), saved)
  const view = await read()
  assert.equal(view.commits.length, 1)
  const doc = projectVersionResource(view, { kind: 'content', resourceId })
  assert.ok(doc.status === 'ok' && doc.entry?.kind === 'data')
  assert.deepEqual(JSON.parse(doc.entry.content), [
    {
      id: hash('file', evidence.revisionId),
      value: { kind: 'file', repositoryId, id: evidence.fileId, revisionId: evidence.revisionId },
    },
    { id: hash('item', contractId), value: '水電 · 式 · 1' },
    {
      id: hash('item', item.id),
      value: '水電 · 式 · 1',
      issues: [{ kind: 'issue', repositoryId, id: '9' }],
    },
  ])
  assert.deepEqual((await revision.get()).data()?.baseline, baseline)
  assert.deepEqual((await archive.collection('issueTraces').doc('pair').get()).data(), trace)
})

void test('從當前文件位置建立 Issue 原子複製同庫有效標籤，移動 HEAD 後僅接受相同重送', async (t) => {
  const { db, root, seed, command, send, scope } = fixture(t)
  await seed
  const access = { ...scope, ownerVersion: null }
  const labels = firestoreClassifications(db, access)
  const site = randomUUID(),
    work = randomUUID(),
    removed = randomUUID(),
    foreign = randomUUID()
  for (const id of [site, work, removed])
    assert.ok(
      await labels.saveLabel({
        action: 'create',
        id,
        name: id,
        version: 0,
        description: '',
        color: 'ffffff',
      }),
    )
  await db.doc('labels/' + foreign).set({ repositoryId: 'other', deleted: false, name: 'other' })
  const push = {
    action: 'push',
    branch: 'main',
    resourceId: 'brief',
    format: 'blocks',
    message: 'site',
    content: JSON.stringify({
      labelIds: [site, removed],
      rows: [
        {
          id: 'a',
          value: '搬運',
          labelIds: [work, site, foreign],
          copyOrigin: { labelId: site, templateKey: 'source:row' },
        },
        { id: 'b', value: '利潤' },
      ],
    }),
  } as const
  const first = await send(command({ ...push, expectedHeadCommitId: null }))
  assert.equal(first.status, 'ok')
  assert.ok(first.commitId)
  assert.ok(await labels.saveLabel({ action: 'delete', id: removed, version: 1 }))
  const source = { branch: 'main', documentId: 'brief', commitId: first.commitId, blockId: 'a' }
  const bus = firestoreEventBus(db, repositoryEventSubscribers)
  const store = firestoreIssues(db).commands({ ...access, id: scope.repositoryId }, bus)
  const create = () => store.create('once', '搬運', '', source)
  await root.update({ archived: true })
  assert.equal(await create(), undefined)
  await root.update({ archived: false, directRoles: [{ uid: 'reader', role: 'read' }] })
  const reader = firestoreIssues(db).commands(
    { ...access, id: scope.repositoryId, subject: 'reader' },
    bus,
  )
  assert.equal(await reader.create('forbidden', '搬運', '', source), undefined)
  assert.equal(await store.create('bad', '搬運', '', { ...source, blockId: 'absent' }), undefined)
  assert.equal((await db.collection('issues').get()).size, 0)
  const [one, two] = await Promise.all([create(), create()])
  assert.ok(one)
  assert.equal(one.id, two?.id)
  assert.deepEqual(one.sourceBlock, source)
  assert.deepEqual((await db.doc('issues/' + one.id).get()).get('copyOrigin'), {
    labelId: site,
    templateKey: 'source:row',
  })
  const target = { kind: 'issue', id: one.id } as const
  const assigned = async () =>
    (await labels.listLabels(target))
      .filter((label) => label.assigned)
      .map((label) => label.id)
      .sort()
  assert.deepEqual(await assigned(), [site, work].sort())
  assert.ok(await labels.saveLabel({ action: 'unassign', id: work, target }))
  assert.equal(
    (await send(command({ ...push, content: '[]', expectedHeadCommitId: first.commitId }))).status,
    'ok',
  )
  assert.equal(await store.create('stale', '搬運', '', source), undefined)
  assert.equal(await store.create('once', '搬運', '', { ...source, blockId: 'b' }), undefined)
  assert.equal((await create())?.id, one.id)
  assert.deepEqual(await assigned(), [site])
  assert.equal((await db.collection('issues').get()).size, 1)
})

void test('26 個地點各 18 個工項由同一份草稿提交，保留相同文字，不帶入費用列或舊連結', async (t) => {
  const { seed, command, send, read, scope } = fixture(t)
  await seed
  const ids = Array.from({ length: 26 }, () => randomUUID())
  const items = Array.from({ length: 18 }, (_, i) => ({
    id: String(i),
    value: '搬運 · SET · 1',
    issues: [{ kind: 'issue' as const, repositoryId: scope.repositoryId, id: '1' }],
  }))
  const copies = draftLabelCopies(
    'brief',
    [...items, { id: 'profit', value: '利潤' }],
    new Set(items.map((item) => item.id)),
    [...ids, ids[0]],
    () => randomUUID(),
  )
  assert.equal(new Set(copies.map((row) => row.id)).size, 468)
  assert.equal(new Set(copies.map((row) => row.copyOrigin?.templateKey)).size, 18)
  assert.ok(copies.every((row) => row.copyOrigin?.labelId === row.labelIds?.[0]))
  for (const id of ids) assert.equal(copies.filter((row) => row.labelIds?.[0] === id).length, 18)
  assert.ok(copies.every((row) => !row.issues && row.value === '搬運 · SET · 1'))
  const result = await send(
    command({
      action: 'push',
      branch: 'main',
      expectedHeadCommitId: null,
      resourceId: 'sites',
      message: 'sites',
      format: 'blocks',
      content: JSON.stringify(copies),
    }),
  )
  assert.equal(result.status, 'ok')
  const entry = (await read()).commits[0].snapshot[0]
  assert.ok(entry.kind === 'data')
  assert.deepEqual(readBlocks(entry.content), copies)
})

void test('工序僅摘錄明選文字，拒絕猜測、非本人、過期與推論期間的撤權，不建立 Issue', async (t) => {
  const { scope, command, send, seed, root, db } = fixture(t)
  await seed
  const store = firestoreVersionControl(db, scope)
  const line = '新設 ACB 搬運定位 · 單位 SET · 數量 1'
  const push = {
    action: 'push',
    branch: 'main',
    resourceId: 'brief',
    format: 'blocks',
    message: 'steps',
    content: JSON.stringify([
      { id: 'x', value: line },
      { id: 'y', value: '利潤 · 單位 SET · 數量 1' },
    ]),
  } as const
  const first = await send(command({ ...push, expectedHeadCommitId: null }))
  assert.equal(first.status, 'ok')
  assert.ok(first.commitId)
  const input = v.parse(stepContract.input, {
    ...scope,
    branch: 'main',
    documentId: 'brief',
    commitId: first.commitId,
    blockId: 'x',
  })
  assert.equal(v.safeParse(stepContract.input, { ...input, text: 'override' }).success, false)
  const candidate = { kind: 'work', steps: ['搬運', '定位', '定位'] } as const
  const infer = (text: string) => {
    assert.equal(text, line)
    return Promise.resolve(v.parse(candidates, candidate))
  }
  const preview = await suggestSteps(scope.subject, input, store, infer)
  assert.deepEqual(v.parse(stepContract.output, preview), {
    status: 'ok',
    kind: 'work',
    steps: ['搬運', '定位'],
  })
  for (const step of ['組合螺絲', 'SET', '數量']) {
    assert.equal(
      (
        await suggestSteps(scope.subject, input, store, () =>
          Promise.resolve({
            kind: 'mixed',
            steps: [step],
          }),
        )
      ).status,
      'invalid-output',
    )
  }
  assert.deepEqual(
    await suggestSteps(scope.subject, { ...input, blockId: 'y' }, store, () =>
      Promise.resolve({
        kind: 'work',
        steps: ['利潤'],
      }),
    ),
    { status: 'ok', kind: 'unknown', steps: [] },
  )
  let calls = 0
  const unavailable = () => {
    calls++
    return Promise.reject(new Error('unavailable'))
  }
  assert.equal((await suggestSteps('other', input, store, unavailable)).status, 'forbidden')
  assert.equal(
    (await suggestSteps(scope.subject, { ...input, commitId: 'old' }, store, unavailable)).status,
    'stale',
  )
  assert.equal(calls, 0)
  assert.equal((await suggestSteps(scope.subject, input, store, unavailable)).status, 'unavailable')
  assert.equal(calls, 1)
  assert.equal(
    (
      await suggestSteps(scope.subject, input, store, async (text) => {
        await root.update({ archived: true })
        return infer(text)
      })
    ).status,
    'stale',
  )
  assert.equal((await suggestSteps(scope.subject, input, store, unavailable)).status, 'stale')
  await root.update({ archived: false })
  assert.equal(
    (
      await suggestSteps(scope.subject, input, store, async (text) => {
        await root.update({ ownerId: 'other' })
        return infer(text)
      })
    ).status,
    'stale',
  )
  await root.update({ ownerId: scope.ownerId })
  assert.equal(
    (
      await suggestSteps(scope.subject, input, store, async (text) => {
        await root.update({ ownerGeneration: 3 })
        return infer(text)
      })
    ).status,
    'stale',
  )
  assert.equal(
    (
      await suggestSteps(scope.subject, input, store, async (text) => {
        assert.equal(
          (
            await send(
              command({
                ...push,
                content: JSON.stringify([{ id: 'x', value: 'changed' }]),
                expectedHeadCommitId: input.commitId,
              }),
            )
          ).status,
          'ok',
        )
        return infer(text)
      })
    ).status,
    'stale',
  )
  assert.equal(calls, 1)
  assert.equal((await db.collection('issues').get()).size, 0)
})

import { createRepository } from '../../../domain/repository/repository.ts'
import assert from 'node:assert/strict'
import { randomUUID, createHash } from 'node:crypto'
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
    return { ...target, ...intent, requestId: randomUUID() } as VersionCommand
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

test('new repository atomically creates one unborn main; concurrent first pushes retain exactly one root', async (t) => {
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

test('initialize, push, branch isolation, concurrent conflicts, pinned PR and idempotent merge', async (t) => {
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

test('fork creates private independently retained history, cross-owner PR is source-authorized and rechecks transfers', async (t) => {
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

test('stale source or target heads cannot merge; close is atomic and does not move heads', async (t) => {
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

test('deletion preserves history and capacity rejects without mutating HEAD or issuing a receipt', async (t) => {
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

test('branch lifecycle, tags, protected reviews, multi-parent merge and template preserve actual history', async (t) => {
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

test('fork sync accepts authorized fast-forward only and replays one receipt', async (t) => {
  const f = fixture(t)
  await f.seed
  const initial = await f.send(f.command({ action: 'initialize' }))
  assert.equal(initial.status, 'ok')
  assert.ok(initial.commitId)
  const fork = await f.send(
    f.command({
      action: 'fork',
      branch: 'main',
      expectedHeadCommitId: initial.commitId!,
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
      expectedHeadCommitId: initial.commitId!,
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
      expectedHeadCommitId: initial.commitId!,
      upstreamBranch: 'main',
      expectedUpstreamHeadCommitId: updated.commitId!,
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
        expectedHeadCommitId: updated.commitId!,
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
      expectedHeadCommitId: updated.commitId!,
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
            expectedHeadCommitId: own.commitId!,
            upstreamBranch: 'main',
            expectedUpstreamHeadCommitId: next.commitId!,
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
            expectedHeadCommitId: own.commitId!,
            upstreamBranch: 'main',
            expectedUpstreamHeadCommitId: next.commitId!,
          },
          child,
        ),
      )
    ).status,
    'forbidden',
  )
})

test('update pull source branch integrates base history atomically and rejects stale revision', async (t) => {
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

test('default branch and PR review lifecycle commit exactly one version and receipt; stale intents leave both unchanged', async (t) => {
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

test('explicit initialization of a newly created root keeps main identity; untouched unborn branch is deletable', async (t) => {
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

import assert from 'node:assert/strict'
import { randomUUID, createHash } from 'node:crypto'
import test from 'node:test'
import * as v from 'valibot'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreVersionControl } from '../../../../../bootstrap/dependencies/repository/firestore/version-control.server.ts'
import { firestoreRepositories } from '../../../../../bootstrap/dependencies/repository/firestore/repository.server.ts'
import { manageVersionControl } from '../../../application/commands/version-control/manage-version-control.ts'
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

test('initialize, push, branch isolation, concurrent conflicts, pinned PR and idempotent merge', async (t) => {
  const f = fixture(t)
  await f.seed
  assert.equal((await f.read()).defaultBranch, null)
  const init = f.command({ action: 'initialize' })
  const initialized = await f.send(init)
  assert.equal(initialized.status, 'ok')
  assert.deepEqual(await f.send(init), initialized)
  const base = (await f.read()).branches[0]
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

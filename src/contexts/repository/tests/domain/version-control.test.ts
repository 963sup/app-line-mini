import assert from 'node:assert/strict'
import test from 'node:test'
import { createBranch, validBranchName } from '../../domain/branches/branch.ts'
import {
  compareCommits,
  createCommit,
  isAncestor,
  type Commit,
  type SnapshotEntry,
} from '../../domain/commits/commit.ts'
import { mergeSnapshots, sameCommit } from '../../domain/commits/merge.ts'
import { createFork } from '../../domain/fork/fork.ts'
import {
  closePullRequest,
  createPullRequest,
  mergePullRequest,
} from '../../domain/pull/pull-request.ts'
import { push } from '../../domain/push/push.ts'

const root = 'repository-a'
const actor = 'actor-a'
const first: SnapshotEntry = {
  kind: 'file',
  resourceId: 'document',
  sourceRepositoryId: root,
  revisionId: 'rev-1',
}

/** Supply deterministic facts without any I/O or implicit wall clock. */
function commit(
  id: string,
  parent: Commit | null,
  snapshot: readonly SnapshotEntry[],
  repositoryId = root,
  rootRepositoryId = root,
) {
  const result = createCommit(
    { id, repositoryId, rootRepositoryId, authorId: actor, committedAt: 1, message: id, snapshot },
    parent,
  )
  assert.ok(result)
  return result
}

/** Build the minimal branch/commit graph used to exercise all five modules together. */
function fixture() {
  const a = commit('a', null, [first])
  const main = createBranch(
    { repositoryId: root, rootRepositoryId: root, name: 'main', createdAt: 1, createdBy: actor },
    a,
  )
  const draft = createBranch(
    { repositoryId: root, rootRepositoryId: root, name: 'draft', createdAt: 1, createdBy: actor },
    a,
  )
  assert.ok(main)
  assert.ok(draft)
  const b = commit('b', a, [{ ...first, revisionId: 'rev-2' }])
  const c = commit('c', a, [{ ...first, revisionId: 'rev-3' }])
  const commits = new Map([a, b, c].map((entry) => [entry.id, entry]))
  return { a, b, c, main, draft, commits }
}

const proposal = {
  id: 'pull-1',
  number: 1,
  title: 'Update document',
  authorId: actor,
  createdAt: 2,
}

test('commits preserve immutable source references and compare additions, removals and modifications', () => {
  const original = { ...first }
  const second: SnapshotEntry = {
    kind: 'wiki',
    resourceId: 'guide',
    revisionId: 'page:1',
    sourceRepositoryId: root,
  }
  const entries = [original, second]
  const a = commit('a', null, entries)
  original.revisionId = 'tampered'
  entries.pop()
  assert.deepEqual(a.snapshot, [first, second])
  assert.ok(Object.isFrozen(a.snapshot) && Object.isFrozen(a.snapshot[0]))
  const third: SnapshotEntry = { ...first, resourceId: 'new' }
  const revised = { ...first, revisionId: 'rev-2' }
  const b = commit('b', a, [revised, third])
  assert.equal(b.parentId, a.id)
  assert.deepEqual(compareCommits(a, b), [
    { kind: 'modified', before: first, after: revised },
    { kind: 'added', after: third },
    { kind: 'removed', before: second },
  ])
  assert.equal(createCommit({ ...b, snapshot: [first, first] }, a), undefined)
  assert.equal(createCommit({ ...b, rootRepositoryId: 'unrelated' }, a), undefined)
  assert.equal(createCommit({ ...b, repositoryId: 'fork' }, null), undefined)
  const other = commit('other', null, [], 'other-repo', 'other-repo')
  assert.equal(compareCommits(a, other), undefined)
})

test('snapshot identity distinguishes resource kinds and survives revision and source changes', () => {
  const wiki: SnapshotEntry = {
    kind: 'wiki',
    resourceId: first.resourceId,
    sourceRepositoryId: root,
    revisionId: 'wiki-1',
  }
  const ancestor = commit('ancestor', null, [first, wiki])
  const revisedFile = { ...first, sourceRepositoryId: 'fork', revisionId: 'rev-2' }
  const revisedWiki = { ...wiki, revisionId: 'wiki-2' }
  const base = commit('base', ancestor, [revisedFile, wiki])
  const head = commit('head', ancestor, [first, revisedWiki])

  assert.equal(createCommit({ ...base, snapshot: [first, revisedFile] }, ancestor), undefined)
  assert.deepEqual(compareCommits(ancestor, base), [
    { kind: 'modified', before: first, after: revisedFile },
  ])
  assert.deepEqual(mergeSnapshots(ancestor, base, head), {
    snapshot: [revisedFile, revisedWiki],
    conflicts: [],
  })
  assert.equal(sameCommit(ancestor, { ...ancestor, snapshot: [wiki, first] }), true)
  assert.equal(sameCommit(ancestor, { ...ancestor, snapshot: [first, revisedWiki] }), false)
})

test('branch names are local and push accepts only the expected fast-forward HEAD', () => {
  const { a, b, c, main, draft, commits } = fixture()
  assert.equal(validBranchName('feature/data'), true)
  for (const name of ['', '../main', 'a//b', 'a b', 'a.lock', '/main'])
    assert.equal(validBranchName(name), false)
  const next = push(draft, a.id, b.id, commits)
  assert.ok(next)
  assert.equal(next.headCommitId, b.id)
  assert.equal(draft.headCommitId, a.id)
  assert.equal(main.headCommitId, a.id)
  assert.equal(push(next, a.id, c.id, commits), undefined)
  assert.equal(push(next, b.id, c.id, commits), undefined)
  assert.equal(push(next, b.id, a.id, commits), undefined)
  assert.equal(push(next, b.id, 'missing', commits), undefined)
  assert.deepEqual(push(next, b.id, b.id, commits), next)
  assert.equal(isAncestor(new Map([[b.id, b]]), root, a.id, b.id), false)
  const cycle = { ...b, parentId: b.id }
  assert.equal(isAncestor(new Map([[b.id, cycle]]), root, a.id, b.id), false)
  assert.equal(isAncestor(new Map([[b.id, cycle]]), root, b.id, b.id), false)
  assert.equal(push(draft, a.id, b.id, new Map([[b.id, b]])), undefined)
})

test('same-repository pull merges atomically without changing the source or creating a duplicate commit', () => {
  const { a, b, c, main, draft, commits } = fixture()
  const head = push(draft, a.id, b.id, commits)!
  assert.equal(createPullRequest(proposal, main, draft), undefined)
  const request = createPullRequest(proposal, main, head)
  assert.ok(request)
  const merged = mergePullRequest(request, main, head, actor, 3, commits)
  assert.ok(merged)
  assert.equal(merged.branch.headCommitId, b.id)
  assert.equal(merged.pullRequest.state, 'merged')
  assert.equal(merged.pullRequest.state === 'merged' && merged.pullRequest.mergeCommitId, b.id)
  assert.equal(request.state, 'open')
  assert.equal(main.headCommitId, a.id)
  assert.equal(head.headCommitId, b.id)
  assert.equal(
    mergePullRequest(request, push(main, a.id, c.id, commits)!, head, actor, 3, commits),
    undefined,
  )
  assert.equal(
    mergePullRequest(request, main, { ...head, headCommitId: c.id }, actor, 3, commits),
    undefined,
  )
  assert.equal(
    mergePullRequest(merged.pullRequest, merged.branch, head, actor, 4, commits),
    undefined,
  )
  const closed = closePullRequest(request, actor, 3)
  assert.ok(closed)
  assert.equal(closed.state, 'closed')
  assert.equal(mergePullRequest(closed, main, head, actor, 4, commits), undefined)
  assert.equal(closePullRequest(closed, actor, 4), undefined)
  const divergent = createPullRequest(proposal, push(main, a.id, c.id, commits)!, head)!
  assert.equal(
    mergePullRequest(divergent, push(main, a.id, c.id, commits)!, head, actor, 3, commits),
    undefined,
  )
})

test('fork retains provenance, supports a cross-fork pull, and rejects unrelated lineage', () => {
  const { a, main, commits } = fixture()
  const input = { repositoryId: 'repository-b', createdBy: 'actor-b', createdAt: 2 }
  const created = createFork(input, main, a)
  assert.ok(created)
  assert.equal(created.fork.parentRepositoryId, root)
  assert.equal(created.fork.rootRepositoryId, root)
  assert.equal(created.fork.sourceCommitId, a.id)
  assert.equal(created.branch.repositoryId, input.repositoryId)
  assert.equal(createFork({ ...input, repositoryId: root }, main, a), undefined)
  const child = createFork({ ...input, repositoryId: 'repository-c' }, created.branch, a)
  assert.ok(child)
  assert.equal(child.fork.parentRepositoryId, input.repositoryId)
  assert.equal(child.fork.rootRepositoryId, root)
  const change = commit(
    'fork-change',
    a,
    [{ ...first, sourceRepositoryId: input.repositoryId, revisionId: 'fork-rev' }],
    input.repositoryId,
  )
  commits.set(change.id, change)
  const forkHead = push(created.branch, a.id, change.id, commits)!
  assert.equal(main.headCommitId, a.id)
  const request = createPullRequest(proposal, main, forkHead)!
  const merged = mergePullRequest(request, main, forkHead, actor, 3, commits)
  assert.ok(merged)
  assert.equal(merged.branch.repositoryId, root)
  assert.equal(merged.branch.headCommitId, change.id)
  assert.equal(compareCommits(a, change)?.[0]?.kind, 'modified')
  const other = commit('other', null, [], 'other-repo', 'other-repo')
  const otherBranch = createBranch(
    { ...main, repositoryId: 'other-repo', rootRepositoryId: 'other-repo' },
    other,
  )!
  commits.set(other.id, other)
  assert.equal(createPullRequest(proposal, main, otherBranch), undefined)
  assert.equal(push(main, a.id, other.id, commits), undefined)
})

import { expect, it } from 'vitest'
import { safeParse } from 'valibot'
import { readOperationContracts } from '../../scripts/operation/operation-contracts.tool.ts'
import { manageVersionControlContract } from '../../src/contexts/collaboration/contracts/repository-version-control-manage-version-control.contract.ts'
import { applyReviewIntent } from '../../src/contexts/collaboration/domain/repository-review.policy.ts'
import { createPullRequest } from '../../src/contexts/collaboration/domain/repository-review-pull-request.aggregate.ts'

const scope = {
  subject: 'author',
  ownerId: 'author',
  repositoryId: crypto.randomUUID(),
  requestId: crypto.randomUUID(),
}
const entries = readOperationContracts()
it.each([
  [
    'repository.fork.create',
    'POST',
    'forks',
    202,
    { action: 'fork', name: 'copy', branch: 'main', expectedHeadCommitId: 'A' },
  ],
  [
    'repository.pullRequest.create',
    'POST',
    'pulls',
    201,
    {
      action: 'create-pull',
      baseBranch: 'main',
      expectedBaseCommitId: 'A',
      headBranch: 'feature',
      headRepositoryId: scope.repositoryId,
      headOwnerId: 'author',
      expectedHeadCommitId: 'B',
      title: 'Review',
    },
  ],
  [
    'repository.pullRequest.update',
    'PATCH',
    'pulls/$pull_number',
    200,
    {
      action: 'update-pull',
      number: 1,
      expectedRevision: 1,
      title: 'Edit',
      body: '',
      draft: false,
    },
  ],
] as const)(
  'routes %s exactly once and rejects the old command',
  (id, method, path, status, old) => {
    expect(entries.filter((e) => e.id === id)).toMatchObject([
      { endpoint: method + ' /api/repos/$owner/$repo/' + path, status },
    ])
    expect(safeParse(manageVersionControlContract.input, { ...scope, ...old }).success).toBe(false)
  },
)
it('preserves omitted fields on a partial pull update and rejects an empty edit', () => {
  const base = {
    name: 'main',
    repositoryId: 'project',
    rootRepositoryId: 'project',
    headCommitId: 'a',
    createdAt: 1,
    createdBy: 'author',
  }
  const pull = createPullRequest(
    { id: 'pull', number: 1, title: 'Initial', authorId: 'author', createdAt: 2 },
    base,
    { ...base, name: 'feature', headCommitId: 'b' },
  )
  if (!pull) throw Error('fixture')
  const consent = { action: 'update-pull' as const, maintainerCanModify: false }
  expect(applyReviewIntent(pull, consent, 'manager', 'request', 3)).toBeUndefined()
  expect(applyReviewIntent(pull, consent, 'author', 'request', 3)).toMatchObject({
    maintainerCanModify: false,
    revision: 2,
  })
  const current = { ...pull, draft: true, body: 'retain', maintainerCanModify: false }
  expect(
    applyReviewIntent(current, { action: 'update-pull', title: 'Updated' }, 'author', 'request', 3),
  ).toMatchObject({
    title: 'Updated',
    body: 'retain',
    draft: true,
    revision: 2,
    maintainerCanModify: false,
  })
  expect(
    applyReviewIntent(current, { action: 'update-pull' }, 'author', 'request', 3),
  ).toBeUndefined()
})

it('selects only reachable commits touching a logical path, including removals, before pagination', async () => {
  const { readVersionResource } =
    await import('../../src/contexts/collaboration/application/repository-read-version-resource.query.ts')
  const { repositoryId, ownerId } = scope
  const file = {
    kind: 'file' as const,
    resourceId: 'guide',
    revisionId: 'one',
    sourceRepositoryId: repositoryId,
  }
  const commits = ['added', 'untouched', 'removed', 'sibling'].map((id, i) => ({
    id,
    repositoryId,
    rootRepositoryId: repositoryId,
    parentId: [null, 'added', 'untouched', 'added'][i],
    committedAt: (i + 1) * 1000,
    authorId: i === 0 ? 'alex' : 'sam',
    message: id,
    snapshot: i < 2 ? [file] : [],
  }))
  const read = (fields: object) =>
    readVersionResource(
      scope,
      { kind: 'commits', ref: 'removed', ...fields },
      {
        read: (fn) =>
          fn({
            access: () =>
              Promise.resolve({
                ownerId,
                ownerGeneration: 1,
                archived: false,
                canRead: true,
                canWrite: false,
                owner: false,
              }),
            state: () =>
              Promise.resolve({
                repositoryId,
                defaultBranch: 'main',
                commits,
                branches: [],
                pulls: [],
              }),
            forks: () => Promise.resolve([]),
          }),
      },
    )
  expect(await read({ path: 'guide' })).toMatchObject({
    commits: [{ id: 'removed' }, { id: 'added' }],
  })
  expect(await read({ path: 'guide', authorId: 'alex' })).toMatchObject({
    commits: [{ id: 'added' }],
  })
  expect(await read({ since: 1500, until: 2500 })).toMatchObject({ commits: [{ id: 'untouched' }] })
  expect(await read({ committerId: 'sam', authorId: 'alex' })).toMatchObject({ commits: [] })
  expect(await read({ committerId: 'sam' })).toMatchObject({
    commits: [{ id: 'removed' }, { id: 'untouched' }],
  })
  expect(await read({ path: 'unknown' })).toMatchObject({ commits: [] })
})
it('rejects invalid commit filter dates and unsupported email identities', async () => {
  const { listCommitsContract } =
    await import('../../src/contexts/collaboration/contracts/repository-version-control-list-commits.contract.ts')
  const read = (fields: object) =>
    safeParse(listCommitsContract.input, {
      ownerId: scope.ownerId,
      repositoryId: scope.repositoryId,
      ...fields,
    })
  expect(read({ since: '2025-02-30T00:00:00Z' }).success).toBe(false)
  expect(read({ author: 'test@example.com' }).success).toBe(false)
  expect(read({ since: '2025-02-15T00:00:00Z', author: 'alex' }).success).toBe(true)
})

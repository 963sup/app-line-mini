import { expect, it, vi } from 'vitest'
import { cancelWorkflowContract } from '../../src/contexts/collaboration/contracts/repository-actions-cancel-workflow.contract.ts'
import { rerunWorkflowContract } from '../../src/contexts/collaboration/contracts/repository-actions-rerun-workflow.contract.ts'
import { enableWorkflowContract } from '../../src/contexts/collaboration/contracts/repository-actions-enable-workflow.contract.ts'
import { disableWorkflowContract } from '../../src/contexts/collaboration/contracts/repository-actions-disable-workflow.contract.ts'
import { resolveRepositoryRoute } from '../../src/contexts/collaboration/adapters/inbound/http/repository/repository/resolve-repository.http.server.ts'
import { jsonEndpoint } from '../../src/infrastructure/http/response/http-json-endpoint.server.ts'

vi.mock('../../src/bootstrap/bootstrap-public.server.ts', () => ({
  withPrincipal: () => {
    throw Error('invalid path reached identity lookup')
  },
}))
vi.mock('../../src/bootstrap/operations/account/account-public.server.ts', () => ({
  slugsForActor: vi.fn(),
}))

it.each([
  ['~uid', '~uuid'],
  ['~uid', 'public'],
  ['', 'repo'],
  ['user', '..'],
])('rejects non-public addresses %s/%s before lookup', async (owner, repo) => {
  const response = await resolveRepositoryRoute(new Request('https://example.org'), { owner, repo })
  expect(response).toMatchObject({ status: 404 })
})
it.each([
  [cancelWorkflowContract, 202],
  [rerunWorkflowContract, 201],
  [enableWorkflowContract, 204],
  [disableWorkflowContract, 204],
] as const)(
  'uses the official success status and never masks denial for $operationId',
  async (contract, status) => {
    for (const outcome of ['ok', 'forbidden']) {
      const response = await jsonEndpoint(
        new Request('https://example.org', { method: contract.http.method, body: '{}' }),
        (x) => x,
        () => ({ status: outcome }),
        {},
        contract.http.status,
      )
      expect(response.status).toBe(outcome === 'ok' ? status : 403)
      if (response.status === 204) expect(response.body).toBeNull()
    }
  },
)

it('reads directories and project collections with GET and creates on the same collection', async () => {
  const { listMyAccountsContract } =
    await import('../../src/contexts/governance/contracts/organization-directory-list-my-accounts.contract.ts')
  const { readAccountContract } =
    await import('../../src/contexts/governance/contracts/organization-directory-read-account.contract.ts')
  const { listMyProjectsContract } =
    await import('../../src/contexts/collaboration/contracts/project-list-my-projects.contract.ts')
  const { createProjectContract } =
    await import('../../src/contexts/collaboration/contracts/project-create-project.contract.ts')
  for (const contract of [listMyAccountsContract, readAccountContract, listMyProjectsContract])
    expect(contract.http.method).toBe('GET')
  expect(createProjectContract.http).toMatchObject({
    method: 'POST',
    path: listMyProjectsContract.http.path,
    status: 201,
  })
})
it('uses owner-specific collections and creates with 201', async () => {
  const { createRepositoryContract } =
    await import('../../src/contexts/collaboration/contracts/repository-create-repository.contract.ts')
  expect(createRepositoryContract.http).toEqual({
    method: 'POST',
    path: '/api/user/repos',
    status: 201,
  })
})
it('applies public user edits with PATCH and returns the official topics key', async () => {
  const { userProfileContract } =
    await import('../../src/contexts/governance/contracts/iam-profile-user-profile.contract.ts')
  expect(userProfileContract.http).toMatchObject({ method: 'PATCH', path: '/api/user/' })
  const { readTopicsContract } =
    await import('../../src/contexts/collaboration/contracts/repository-version-control-read-topics.contract.ts')
  const { parse } = await import('valibot')
  expect(
    parse(readTopicsContract.output, { status: 'ok', names: ['site'], version: 1 }),
  ).toMatchObject({ names: ['site'] })
})
it('rejects mixed commands and unknown issue fields before dispatch', async () => {
  const { issueCommandInput } =
    await import('../../src/contexts/collaboration/contracts/repository-issue-operation-input.schema.ts')
  const { safeParse } = await import('valibot')
  const resource = { ownerId: 'user', repositoryId: 'repo' }
  const body = { title: 'Review', requestId: 'one' }
  expect(safeParse(issueCommandInput('create'), { resource, body }).success).toBe(true)
  for (const extra of [
    { state: 'closed' },
    { number: 10 },
    { issue_number: 2 },
    { repositoryId: 'other' },
  ]) {
    expect(
      safeParse(issueCommandInput('create'), { resource, body: { ...body, ...extra } }).success,
    ).toBe(false)
  }
})
it('validates pagination and returns arrays on repository collections', async () => {
  const { listBranchesContract: branches } =
    await import('../../src/contexts/collaboration/contracts/repository-version-control-list-branches.contract.ts')
  const { safeParse, parse } = await import('valibot')
  const scope = { ownerId: 'owner', repositoryId: '616331d4-2df7-41d7-934e-5c64dc59bdb9' }
  expect(parse(branches.input, scope)).toMatchObject({ page: 1, per_page: 30 })
  for (const page of ['0', '1.5', '-2', '010', '9007199254740993'])
    expect(safeParse(branches.input, { ...scope, page }).success).toBe(false)
  expect(safeParse(branches.input, { ...scope, per_page: '101' }).success).toBe(false)
  expect(parse(branches.output, [])).toEqual([])
  expect(parse(branches.input, { ...scope, protected: 'false', page: '2' })).toMatchObject({
    protected: false,
    page: 2,
  })
})
it('mounts authenticated user and comment collection reads alongside writes', async () => {
  const { readFileSync } = await import('node:fs')
  for (const route of [
    'user/index.ts',
    'repos/$owner/$repo/issues/$issue_number/comments/route.ts',
  ]) {
    expect(readFileSync('src/interfaces/routes/api/' + route, 'utf8')).toMatch(/\bGET:/)
  }
})
it('has a distinct collection contract for workflow runs',async()=>{
 const {readActionRunsContract:contract}=await import('../../src/contexts/collaboration/contracts/repository-actions-read-action-runs.contract.ts')
 const {parse}=await import('valibot')
 expect(contract.http.path).toBe('/api/repos/$owner/$repo/actions/runs/')
 const empty={status:'ok',total_count:0,workflow_runs:[]}
 expect(parse(contract.output,empty)).toEqual(empty)
})

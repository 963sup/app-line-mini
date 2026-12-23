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

it('binds private directories and project commands to distinct typed operations', async () => {
  const { listMyAccountsContract } =
    await import('../../src/contexts/governance/contracts/organization-directory-list-my-accounts.contract.ts')
  const { readAccountContract } =
    await import('../../src/contexts/governance/contracts/organization-directory-read-account.contract.ts')
  const { listMyProjectsContract } =
    await import('../../src/contexts/collaboration/contracts/project-list-my-projects.contract.ts')
  const { createProjectContract } =
    await import('../../src/contexts/collaboration/contracts/project-create-project.contract.ts')
  for (const c of [listMyAccountsContract, readAccountContract])
    expect(c).not.toHaveProperty('http')
  const v = await import('valibot')
  expect(v.safeParse(listMyProjectsContract.input, { projectNumber: 1, graph: true }).success).toBe(
    true,
  )
  expect(
    v.safeParse(listMyProjectsContract.input, { projectNumber: 1, summaryOnly: true }).success,
  ).toBe(false)
  expect(v.safeParse(createProjectContract.input, { title: 'demo' }).success).toBe(false)
  expect(v.safeParse(createProjectContract.input, { title: 'demo', requestId: 'r' }).success).toBe(
    true,
  )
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
  const branch = { name: 'main', protected: false, commit: { sha: 'rev', url: '/api/commits/rev' } }
  expect(parse(branches.output, [branch])).toEqual([branch])
  expect(safeParse(branches.output, [{ ...branch, commit: null }]).success).toBe(false)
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
it('has a distinct collection contract for workflow runs', async () => {
  const { readActionRunsContract: contract } =
    await import('../../src/contexts/collaboration/contracts/repository-actions-read-action-runs.contract.ts')
  const { parse } = await import('valibot')
  expect(contract.http.path).toBe('/api/repos/$owner/$repo/actions/runs/')
  const empty = { status: 'ok', total_count: 0, workflow_runs: [] }
  expect(parse(contract.output, empty)).toEqual(empty)
  for (const total_count of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1])
    expect(() => parse(contract.output, { ...empty, total_count })).toThrow()
})
it('keeps the authorized workflow total across pages and rejects ambiguous addresses', async () => {
  const { readActionRunsContract: list } =
    await import('../../src/contexts/collaboration/contracts/repository-actions-read-action-runs.contract.ts')
  const { readActionRunContract: detail } =
    await import('../../src/contexts/collaboration/contracts/repository-actions-read-action-run.contract.ts')
  const { safeParse, parse } = await import('valibot')
  const resource = { ownerId: 'user', repositoryId: 'repo' }
  const address = { ...resource, runId: 'a'.repeat(64) }
  expect(safeParse(detail.input, { resource }).success).toBe(false)
  expect(safeParse(list.input, { resource: address }).success).toBe(false)
  expect(safeParse(list.input, { resource, page: '0' }).success).toBe(false)
  const query = parse(list.input, { resource, page: '3', per_page: '30' })
  const { readActionRuns } =
    await import('../../src/contexts/collaboration/application/repository-read-action-runs.query.ts')
  expect(
    await readActionRuns('subject', query, (_, scope) => {
      expect(scope).toMatchObject({ offset: 60, limit: 30 })
      return Promise.resolve({ runs: [], total: 57 })
    }),
  ).toEqual({ status: 'ok', runs: [], total: 57 })
  expect(await readActionRuns('subject', query, () => Promise.resolve(undefined))).toEqual({
    status: 'not-found',
  })
})

it('compares only commits reachable exclusively from head and pages changes on a single commit', async () => {
  const { readVersionResource } =
    await import('../../src/contexts/collaboration/application/repository-read-version-resource.query.ts')
  const ownerId = 'owner',
    repositoryId = '616331d4-2df7-41d7-934e-5c64dc59bdb9'
  const scope = { subject: 'member', ownerId, repositoryId }
  const commits = ['root', 'first', 'last', 'side'].map((id, i) => ({
    id,
    parentId: [null, 'root', 'first', 'root'][i],
    repositoryId,
    rootRepositoryId: repositoryId,
    committedAt: i,
    authorId: 'member',
    message: id,
    snapshot: Array.from({ length: i }, (_, j) => ({
      kind: 'file' as const,
      resourceId: String(j),
      revisionId: 'r',
      sourceRepositoryId: repositoryId,
    })),
  }))
  const read = (query: Parameters<typeof readVersionResource>[1], canRead = true) =>
    readVersionResource(scope, query, {
      read: (fn) =>
        fn({
          access: () =>
            Promise.resolve({
              ownerId,
              ownerGeneration: 1,
              archived: false,
              canRead,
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
    })
  const compare = {
    kind: 'compare' as const,
    basehead: 'side...last',
    paged: true,
    page: 2,
    per_page: 1,
  }
  expect(await read(compare, false)).toEqual({ status: 'not-found' })
  expect(await read(compare)).toMatchObject({ commits: [{ id: 'last' }], total_commits: 2 })
  expect(await read(compare)).not.toHaveProperty('files')
  expect(await read({ kind: 'commit', ref: 'side', page: 2, per_page: 1 })).toMatchObject({
    files: [{ after: { resourceId: '1' } }],
  })
})

it('keeps creation authority on the directory RPC and exposes repository arrays on HTTP', async () => {
  const { listRepositoriesContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-list-repositories.contract.ts')
  const { parse, safeParse } = await import('valibot')
  const directory = { status: 'ok', canCreate: true, repositories: [{ id: 'r', name: 'site' }] }
  expect(safeParse(c.output, directory).success).toBe(false)
  const { repositoryIdentity, repositoryOwner } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const rows = directory.repositories.map((row) => ({
    ...repositoryIdentity(
      row.id,
      repositoryOwner(new Request('https://example.org'), 'owner', 'acme'),
      row.name,
    ),
    ...row,
    node_id: 'Repository:' + row.id,
    has_issues: true,
    has_wiki: true,
    has_projects: true,
    has_discussions: true,
    has_pages: false,
    mirror_url: null,
    license: null,
    disabled: false,
    has_downloads: true,
    is_template: false,
    merge_commit_title: 'PR_TITLE',
    merge_commit_message: 'BLANK',
    pull_request_creation_policy: 'all',
    has_pull_requests: true,
    allow_merge_commit: true,
    allow_update_branch: true,
    allow_forking: true,
    visibility: 'private',
    private: true,
    description: null,
    homepage: null,
    archived: false,
  }))
  expect(safeParse(c.output, rows).success).toBe(false)
  const summary = { ...rows[0], summaryOnly: true }
  expect(safeParse(c.output, [summary]).success).toBe(false)
  expect(
    parse(c.rpcOutput, {
      ...directory,
      repositories: [{ ...directory.repositories[0], summaryOnly: true }],
    }),
  ).toMatchObject({ repositories: [{ summaryOnly: true }] })
  for (const fork of [true, false]) {
    const full = { ...rows[0], fork }
    expect(parse(c.output, [full])).toEqual([full])
    expect(safeParse(c.output, [{ ...summary, fork }]).success).toBe(false)
  }
  for (const key of Object.keys(rows[0]).filter(
    (k) => k.endsWith('_url') || k === 'owner' || k === 'full_name',
  )) {
    expect(safeParse(c.output, [{ ...rows[0], fork: false, [key]: undefined }]).success, key).toBe(
      false,
    )
  }
  expect(safeParse(c.output, directory.repositories).success).toBe(false)
  expect(parse(c.rpcOutput, directory)).toEqual(directory)
  expect(safeParse(c.input, { ownerId: 'owner', page: '0' }).success).toBe(false)
})

it('enables diagnostic timing only for the requested workflow attempt', async () => {
  const { queueRun, finishRun, retryRun } =
    await import('../../src/contexts/collaboration/domain/repository-actions-manual-workflow.policy.ts')
  const { safeParse } = await import('valibot')
  const command = {
    action: 'rerun',
    ownerId: 'owner',
    subject: 'actor',
    repositoryId: '616331d4-2df7-41d7-934e-5c64dc59bdb9',
    runId: 'a'.repeat(64),
    requestId: '616331d4-2df7-41d7-934e-5c64dc59bdb8',
    expectedAttempt: 1,
  }
  expect(
    safeParse(rerunWorkflowContract.input, { ...command, enable_debug_logging: true }).success,
  ).toBe(true)
  expect(
    safeParse(rerunWorkflowContract.input, { ...command, enable_debug_logging: 'true' }).success,
  ).toBe(false)
  const initial = queueRun({
    runNumber: 17,
    ...command,
    id: command.runId,
    actorId: 'actor',
    ref: 'main',
    commitId: 'private-ref',
    at: 1,
    ownerGeneration: 1,
  })
  if (!initial) throw Error('missing initial run')
  expect(initial.runNumber).toBe(17)
  expect(
    finishRun({ ...initial, conclusion: 'failure' }, 1, 2, { conclusion: 'cancelled', log: 'x' }),
  ).toBeUndefined()
  const first = finishRun(initial, 1, 2, { conclusion: 'failure', log: 'failed' })
  if (!first) throw Error('missing first attempt')
  for (const debug of [true, false]) {
    const queued = retryRun(first, 'actor', 3, debug)
    expect(queued?.runNumber).toBe(17)
    expect(queued?.attempts.at(-1)?.number).toBe(2)
    expect(
      retryRun(
        { ...first, attempts: first.attempts.map((a) => ({ ...a, number: 9 })) },
        'actor',
        3,
      ),
    ).toBeUndefined()
    if (!queued) throw Error('missing retry')
    const run = finishRun(queued, 2, 11, { conclusion: 'failure', startedAt: 5, log: 'failed' })
    expect(run?.attempts[0].log).toBe('failed')
    expect(run?.attempts[1].log).toBe(
      debug ? 'failed\nAttempt 2, queued 2 ms, processing 6 ms' : 'failed',
    )
  }
})

it('allocates one positive run number per new execution and rejects unsafe counters', async () => {
  const { nextRunNumber } =
    await import('../../src/contexts/collaboration/domain/repository-actions-run.vo.ts')
  expect([0, 1, 17, Number.MAX_SAFE_INTEGER - 1].map(nextRunNumber)).toEqual([
    1,
    2,
    18,
    Number.MAX_SAFE_INTEGER,
  ])
  for (const value of [undefined, null, -1, 0.5, '1', Number.MAX_SAFE_INTEGER])
    expect(nextRunNumber(value)).toBeUndefined()
})

it('binds dispatch ref and the pinned head once, varying only the success representation', async () => {
  const { dispatchWorkflowContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-actions-dispatch-workflow.contract.ts')
  const { safeParse, parse } = await import('valibot')
  const data = {
    action: 'dispatch',
    ownerId: 'owner',
    subject: 'member',
    repositoryId: '616331d4-2df7-41d7-934e-5c64dc59bdb9',
    requestId: '616331d4-2df7-41d7-934e-5c64dc59bdb8',
    ref: 'main',
    inputs: { expectedHeadCommitId: 'head' },
  }
  expect(parse(c.input, data)).toMatchObject({ ref: 'main', return_run_details: false })
  expect(safeParse(c.input, { ...data, branch: 'other' }).success).toBe(false)
  expect(safeParse(c.input, { ...data, inputs: {} }).success).toBe(false)
  expect(safeParse(c.output, { status: 'ok', runId: 'id' }).success).toBe(false)
  const { contractJsonEndpoint } =
    await import('../../src/infrastructure/http/response/http-json-endpoint.server.ts')
  for (const details of [true, false])
    for (const allowed of [true, false]) {
      const request = new Request('https://example.org', {
        method: 'POST',
        body: JSON.stringify({ ...data, return_run_details: details }),
      })
      const response = await contractJsonEndpoint(request, c, () =>
        Promise.resolve(
          allowed
            ? {
                status: 'ok' as const,
                workflow_run_id: 'a'.repeat(64),
                run_url: 'https://example.org/api/run',
                html_url: 'https://example.org/run',
              }
            : { status: 'forbidden' as const, message: 'Forbidden' },
        ),
      )
      expect(response.status).toBe(!allowed ? 403 : details ? 200 : 204)
      if (response.status === 204) expect(response.body).toBeNull()
    }
})

it('patches only named properties and rejects duplicate names and stale versions atomically', async () => {
  const { changeMetadata, emptyMetadata } =
    await import('../../src/contexts/collaboration/domain/repository-metadata.vo.ts')
  const current = {
    ...emptyMetadata,
    properties: [
      { name: 'cost', value: 'A' },
      { name: 'site', value: 'B' },
    ],
  }
  const update = { action: 'set-properties' as const, properties: [{ name: 'cost', value: 'C' }] }
  expect(changeMetadata(current, 0, update)?.properties).toEqual([
    { name: 'cost', value: 'C' },
    { name: 'site', value: 'B' },
  ])
  expect(
    changeMetadata(current, 0, { ...update, properties: [{ name: 'cost', value: null }] })
      ?.properties,
  ).toEqual([{ name: 'site', value: 'B' }])
  expect(
    changeMetadata(current, 0, {
      ...update,
      properties: [...update.properties, ...update.properties],
    }),
  ).toBeUndefined()
  expect(changeMetadata(current, 1, update)).toBeUndefined()
  expect(current.properties[0].value).toBe('A')
})

it('checks required fields inside arrays against referenced GitHub integer schemas', async () => {
  const { outputGap, loadGitHub } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const v = await import('valibot')
  const spec = loadGitHub()
  const schema = {
    type: 'object',
    required: ['runs'],
    properties: {
      runs: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id'],
          properties: { id: { $ref: '#/components/schemas/workflow-run-id' } },
        },
      },
    },
  }
  expect(
    outputGap(spec, schema, v.object({ runs: v.array(v.object({ id: v.string() })) })),
  ).toContain('runs[].id')
  expect(
    outputGap(spec, schema, v.object({ runs: v.array(v.object({ id: v.number() })) })),
  ).toContain('integer')
  expect(
    outputGap(
      spec,
      schema,
      v.object({ runs: v.array(v.object({ id: v.pipe(v.number(), v.safeInteger()) })) }),
    ),
  ).toBeUndefined()
})

it('proves each REST response alternative and rejects ambiguous or incomplete composites', async () => {
  const { outputGap, loadGitHub } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const v = await import('valibot')
  const spec = loadGitHub()
  const text = { type: 'string' }
  const id = { type: 'object', required: ['id'], properties: { id: text } }
  const name = { type: 'object', required: ['name'], properties: { name: text } }
  const value = { oneOf: [text, { type: 'array', items: text }] }
  expect(outputGap(spec, value, v.union([v.string(), v.array(v.string())]))).toBeUndefined()
  expect(outputGap(spec, value, v.array(v.number()))).toBeTruthy()
  const empty = v.strictTuple([])
  expect(outputGap(spec, { type: 'array', items: { type: 'string' } }, empty)).toBeUndefined()
  expect(outputGap(spec, { type: 'array', minItems: 1 }, empty)).toBeTruthy()
  expect(
    outputGap(spec, { type: 'array', items: { type: 'string' } }, v.strictTuple([v.number()])),
  ).toBeTruthy()
  expect(v.safeParse(empty, [1]).success).toBe(false)
  const closed = { type: 'object', properties: {}, additionalProperties: false }
  expect(outputGap(spec, closed, v.object({ id: v.string() }))).toBeTruthy()
  expect(outputGap(spec, { oneOf: [id, closed] }, v.object({ id: v.string() }))).toBeUndefined()
  expect(
    outputGap(
      spec,
      { oneOf: [id, { ...closed, additionalProperties: true }] },
      v.object({ id: v.string() }),
    ),
  ).toBeTruthy()
  const variant = (...values: Array<string>) => ({
    type: 'object',
    required: ['type'],
    properties: { type: { type: 'string', enum: values } },
  })
  const file = v.object({ type: v.literal('file') })
  expect(outputGap(spec, { oneOf: [variant('file'), variant('symlink')] }, file)).toBeUndefined()
  expect(
    outputGap(spec, { oneOf: [variant('file'), variant('file', 'symlink')] }, file),
  ).toBeTruthy()
  expect(outputGap(spec, { oneOf: [id, id] }, v.object({ id: v.string() }))).toBeTruthy()
  expect(outputGap(spec, { anyOf: [id, id] }, v.object({ id: v.string() }))).toBeUndefined()
  expect(outputGap(spec, { allOf: [id, name] }, v.object({ id: v.string() }))).toContain('name')
  expect(
    outputGap(spec, { allOf: [id, name] }, v.object({ id: v.string(), name: v.string() })),
  ).toBeUndefined()
  expect(
    outputGap(spec, { type: 'string', nullable: true }, v.nullable(v.string())),
  ).toBeUndefined()
  expect(outputGap(spec, text, v.nullable(v.string()))).toBeTruthy()
  expect(outputGap(spec, text, v.null())).toBeTruthy()
  const flag = { type: 'boolean' }
  expect(outputGap(spec, flag, v.literal(true))).toBeUndefined()
  expect(outputGap(spec, flag, v.literal(false))).toBeUndefined()
  expect(outputGap(spec, flag, v.literal('false'))).toBeTruthy()
  expect(outputGap(spec, { ...flag, enum: [true] }, v.literal(false))).toBeTruthy()
  const license = spec.components.schemas['nullable-license-simple']!
  expect(outputGap(spec, license, v.null())).toBeUndefined()
  expect(outputGap(spec, license, v.union([v.null(), v.string()]))).toBeTruthy()
  expect(
    outputGap(
      spec,
      { oneOf: [id, name] },
      v.object({ id: v.string(), name: v.optional(v.string()) }),
    ),
  ).toBeTruthy()
})

it('audits the public request body separately from route and principal fields', async () => {
  const { bodyKeys } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const v = await import('valibot')
  expect(
    bodyKeys(v.strictObject({ resource: v.string(), body: v.strictObject({ title: v.string() }) })),
  ).toEqual(['title'])
  expect(bodyKeys(v.strictObject({ body: v.string(), title: v.string() }))).toEqual([
    'body',
    'title',
  ])
})

it('filters authorized repository rows before paging and rejects conflicting selectors', async () => {
  const { listPersonalRepositoriesContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-list-personal-repositories.contract.ts')
  const { directoryPage } =
    await import('../../src/contexts/collaboration/contracts/repository-list-repositories.contract.ts')
  const v = await import('valibot')
  const rows = [
    { name: 'a' },
    { name: 'b', visibility: { visible: true } },
    { name: 'c', visibility: { visible: true } },
  ]
  const input = { ownerId: 'u', visibility: 'public', page: '2', per_page: '1' }
  expect(directoryPage(rows, v.parse(c.input, input))).toEqual([rows[2]])
  expect(v.safeParse(c.input, { ...input, type: 'owner' }).success).toBe(false)
  expect(v.safeParse(c.input, { ownerId: 'u', affiliation: 'bogus' }).success).toBe(false)
})
it('retains the repository description in the authorized creation transaction', async () => {
  const { createRepositoryForActor } =
    await import('../../src/contexts/collaboration/application/repository-create-repository.command.ts')
  const { createRepositoryContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-create-repository.contract.ts')
  const v = await import('valibot')
  const data = v.parse(c.input, { name: 'demo', description: '  Notes ', private: true })
  await createRepositoryForActor(
    'u',
    { ...data, ownerId: 'u' },
    {
      owner: () => Promise.resolve({ owner: { kind: 'User', id: 'u' } }),
      create: (creation) => {
        expect(creation.repository.description).toBe('Notes')
        return Promise.resolve(false)
      },
    },
    { id: 'repo', at: 1 },
  )
  expect(v.safeParse(c.input, { name: 'x', private: false }).success).toBe(false)
})
it('passes workflow branch to the count and page source', async () => {
  const { readActionRunsContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-actions-read-action-runs.contract.ts')
  const { readActionRuns } =
    await import('../../src/contexts/collaboration/application/repository-read-action-runs.query.ts')
  const { parse } = await import('valibot')
  const input = parse(c.input, { resource: { ownerId: 'u', repositoryId: 'r' }, branch: 'main' })
  await readActionRuns('u', input, (_, q) => {
    expect(q).toMatchObject({ branch: 'main' })
    return Promise.resolve({ runs: [], total: 0 })
  })
})
it('keeps status, deletion and locale out of the public profile patch', async () => {
  const { userProfileContract: c } =
    await import('../../src/contexts/governance/contracts/iam-profile-user-profile.contract.ts')
  const { safeParse } = await import('valibot')
  expect(safeParse(c.input, { name: 'Ada' }).success).toBe(true)
  for (const bad of [
    { action: 'delete', confirm: true },
    { name: 'Ada', action: 'rename' },
    { name: 'Ada', hireable: 'true' },
  ])
    expect(safeParse(c.input, bad).success).toBe(false)
})

it('accepts one atomic repository patch, rejecting mixed addresses, forged identity and unsupported keys', async () => {
  const { repositoryPatch } =
    await import('../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts')
  expect(
    repositoryPatch({
      name: 'new',
      description: 'notes',
      archived: true,
      expectedVersion: 2,
      homepage: 'https://example.org',
    }),
  ).toMatchObject({ name: 'new', description: 'notes', archived: true, expectedVersion: 2 })
  expect(repositoryPatch({ homepage: null })).toMatchObject({ homepage: null })
  for (const body of [
    {},
    { homepage: 'ftp://example.org' },
    { homepage: 'https://alice@example.org' },
    { homepage: 'https://example.org', archived: true },
    { id: 'forged', name: 'x' },
    { address: 'x', name: 'y' },
    { name: 'x', private: false },
    { archived: 1 },
    { description: 'a'.repeat(513) },
  ])
    expect(() => repositoryPatch(body)).toThrow()
})
it('checks constrained primitive outputs and rejects enum values outside the official domain', async () => {
  const { outputGap, loadGitHub } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const v = await import('valibot')
  const spec = loadGitHub()
  const role = { type: 'string', enum: ['member', 'maintainer'] }
  expect(outputGap(spec, role, v.picklist(['member', 'maintainer']))).toBeUndefined()
  expect(outputGap(spec, role, v.literal('admin'))).toBeTruthy()
  expect(outputGap(spec, role, v.string())).toBeTruthy()
})

it('applies exclusive repository time bounds before pagination, never classifying internal as public', async () => {
  const { listPersonalRepositoriesContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-list-personal-repositories.contract.ts')
  const { directoryPage } =
    await import('../../src/contexts/collaboration/contracts/repository-list-repositories.contract.ts')
  const { parse, safeParse } = await import('valibot')
  const since = '2026-03-01T00:00:00Z',
    before = '2026-03-02T00:00:00Z'
  const query = parse(c.input, { ownerId: 'u', since, before, visibility: 'public' })
  const visibility = { visible: true }
  const row = { name: 'current', visibility, modifiedAt: Date.parse(since) + 1 }
  expect(
    directoryPage(
      [
        { ...row, modifiedAt: Date.parse(since) },
        row,
        { ...row, modifiedAt: Date.parse(before) },
        { ...row, visibility: { visible: true, kind: 'internal' } },
        { name: 'hidden', visibility },
      ],
      query,
    ),
  ).toEqual([row])
  expect(safeParse(c.input, { ownerId: 'u', since: '2026-02-30T12:00:00Z' }).success).toBe(false)
})

it('bounds workflow event counts to the requested UTC dates before paging', async () => {
  const { readActionRunsContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-actions-read-action-runs.contract.ts')
  const { readActionRuns } =
    await import('../../src/contexts/collaboration/application/repository-read-action-runs.query.ts')
  const v = await import('valibot')
  const input = {
    resource: { ownerId: 'u', repositoryId: 'r' },
    branch: 'main',
    event: 'issues',
    created: '2024-02-29..2024-03-01',
    status: 'neutral',
    check_suite_id: '9007199254740993',
  }
  const parsed = v.parse(c.input, input)
  await readActionRuns('u', parsed, (_, q) => {
    expect(q).toMatchObject({
      branch: 'main',
      event: 'issue.closed',
      created: { from: Date.UTC(2024, 1, 29), until: Date.UTC(2024, 2, 2) },
      status: 'neutral',
      checkSuiteId: '9007199254740993',
    })
    return Promise.resolve({ runs: [], total: 0 })
  })
  for (const created of ['2023-02-29', '2024-02-02..2024-01-01', 'bad'])
    expect(v.safeParse(c.input, { ...input, created }).success).toBe(false)
  expect(v.safeParse(c.input, { ...input, check_suite_id: '1.5' }).success).toBe(false)
})

it('reports unsupported query alternatives even when a selector name is present', async () => {
  const { queryGaps } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const v = await import('valibot')
  const params = [
    { name: 'type', schema: { enum: ['all', 'owner', 'member'] } },
    { name: 'sort', schema: { enum: ['created', 'updated'] } },
    { name: 'page' },
  ]
  expect(
    queryGaps(
      params,
      v.object({
        type: v.optional(v.picklist(['owner', 'all'])),
        sort: v.optional(v.literal('created')),
      }),
    ),
  ).toEqual(['type=member', 'sort=updated', 'page'])
  expect(
    queryGaps(
      params,
      v.object({
        type: v.picklist(['owner', 'member', 'all']),
        sort: v.picklist(['created', 'updated']),
        page: v.number(),
      }),
    ),
  ).toEqual([])
})

it('audits a complete PATCH once and rejects partial, duplicate or foreign action evidence', async () => {
  const { patchFields } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const { manageRepositoryContract: repo } =
    await import('../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts')
  const { updateIssueContract: issue } =
    await import('../../src/contexts/collaboration/contracts/repository-issue-update-issue.contract.ts')
  for (const contract of [repo, issue]) {
    const ops = Object.entries(contract.actions).map(([action, entry]) => ({
      action,
      id: entry.operationId,
      file: 'one',
      exportName: 'contract',
      endpoint: 'PATCH ' + contract.http.path,
    }))
    const fields = patchFields(contract, ops)
    expect(fields).toEqual(
      expect.arrayContaining(
        contract === repo
          ? ['name', 'description', 'archived', 'private', 'visibility']
          : [
              'title',
              'body',
              'state',
              'state_reason',
              'assignee',
              'assignees',
              'labels',
              'milestone',
              'duplicate_issue_id',
            ],
      ),
    )
    for (const key of [
      'action',
      'resource',
      'ownerId',
      ...(contract === issue ? ['private'] : ['labels']),
    ])
      expect(fields).not.toContain(key)
    for (const bad of [
      ops.slice(1),
      [...ops.slice(1), ops[1]],
      ops.map((o) => ({ ...o, id: 'unknown' })),
      ops.map((o, i) => (i ? o : { ...o, file: 'other' })),
    ]) {
      expect(patchFields(contract, bad)).toBeUndefined()
    }
  }
})

it('classifies contract evidence independently of the HTTP spelling without waiving checks', async () => {
  const { contractScope } = await import('../../scripts/operation/operation-openapi.tool.ts')
  expect(contractScope('/api/repos/$owner/$repo/issues/')).toBe('direct')
  expect(contractScope('/repos/{owner}/{repo}/actions/runs/{run_id}')).toBe('adapted')
  expect(contractScope('/api/repos/$owner/$repo/pulls')).toBe('adapted')
  expect(contractScope('/api/finance/claims')).toBe('extension')
  expect(contractScope('/api/telegram/webhook')).toBe('integration')
  expect(contractScope('/api/telegram/unrecognized')).toBe('direct')
})

it('audits Firestore fork fields while distinguishing absent Git transport from missing owner information', async () => {
  const { auditGitHub } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const { readApiRoutes, readOperationContracts } =
    await import('../../scripts/operation/operation-contracts.tool.ts')
  const path = '/api/repos/$owner/$repo/forks'
  const routes = [...readApiRoutes()].filter((route) => route.path === path)
  const audit = await auditGitHub(routes, readOperationContracts())
  const endpoint = 'GET ' + path
  const fields = audit.fields.filter((entry) => entry.endpoint === endpoint)
  expect(fields).toContainEqual(
    expect.objectContaining({ field: 'git_refs_url', policy: 'excluded', gap: 'missing' }),
  )
  expect(fields).not.toContainEqual(
    expect.objectContaining({ field: 'owner', policy: 'direct', gap: 'missing' }),
  )
  const response = audit.issues.find(
    (entry) => entry.endpoint === endpoint && entry.rule === 'response',
  )
  expect(response).toBeUndefined()
  const { directOutputGap, loadGitHub } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const { forkSchema } =
    await import('../../src/contexts/collaboration/contracts/repository-version-resource.schema.ts')
  const v = await import('valibot')
  const spec = loadGitHub()
  const missingOwner = v.omit(forkSchema, ['owner'])
  const minimal = spec.components.schemas['minimal-repository']
  if (!minimal) throw Error('Missing minimal-repository schema')
  expect(directOutputGap(spec, minimal, missingOwner)).toContain('owner')
})

it('reports shared PATCH coverage once, retaining response and incomplete dispatch evidence', async () => {
  const { auditGitHub } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const { readApiRoutes, readOperationContracts } =
    await import('../../scripts/operation/operation-contracts.tool.ts')
  const path = '/api/repos/$owner/$repo/issues/$issue_number'
  const routes = [...readApiRoutes()].filter((r) => r.path === path)
  const ops = readOperationContracts().filter((o) => o.endpoint === 'PATCH ' + path)
  const audit = async (actions: typeof ops) =>
    (await auditGitHub(routes, actions)).issues.filter((i) => i.endpoint === 'PATCH ' + path)
  const full = await audit(ops)
  expect(full.some((i) => i.rule === 'dispatch')).toBe(false)
  expect(full.filter((i) => i.rule === 'request')).toEqual([])
  expect(full.filter((i) => i.rule === 'response')).toEqual([])
  const auditResult = await auditGitHub(routes, ops)
  const representations = auditResult.representations.filter((i) => i.endpoint === 'PATCH ' + path)
  expect(representations).toHaveLength(ops.length)
  for (const op of ops)
    expect(representations.some((i) => i.detail.startsWith(op.id + ' '))).toBe(true)
  expect((await audit(ops.slice(1))).some((i) => i.rule === 'dispatch')).toBe(true)
})

it('retains unmapped failures for provider, enterprise and revision routes', async () => {
  const { auditGitHub } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const { readApiRoutes } = await import('../../scripts/operation/operation-contracts.tool.ts')
  const scopeByPath = new Map([
    ['/api/telegram/webhook', 'integration'],
    ['/api/finance/claims', 'extension'],
    ['/api/repos/$owner/$repo/version-control', 'adapted'],
  ])
  const routes = [...readApiRoutes()].filter((r) => scopeByPath.has(r.path))
  const { issues } = await auditGitHub(routes, [])
  for (const [path, scope] of scopeByPath)
    expect(issues).toContainEqual(
      expect.objectContaining({ endpoint: 'POST ' + path, scope, rule: 'unmapped' }),
    )
})

it('permits a bounded string identity only at approved resource fields and keeps numeric issue numbers', async () => {
  const { fieldPolicy } = await import('../../scripts/operation/operation-openapi.tool.ts')
  expect(fieldPolicy('id')).toBe('representation')
  expect(fieldPolicy('number')).toBe('direct')
  expect(fieldPolicy('allow_merge_commit')).toBe('adapted')
  expect(fieldPolicy('gitignore_template')).toBe('adapted')
  expect(fieldPolicy('hash_algorithm')).toBe('excluded')
  expect(fieldPolicy('unknown_url')).toBe('direct')
})

it('uses resource ID representation without accepting loose IDs, string numbers or missing siblings', async () => {
  const { directOutputGap, loadGitHub } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const v = await import('valibot')
  const spec = loadGitHub()
  const schema = {
    type: 'object',
    required: ['id', 'number'],
    properties: { id: { type: 'integer' }, number: { type: 'integer' } },
  }
  const id = v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))
  const number = v.pipe(v.number(), v.safeInteger())
  expect(directOutputGap(spec, schema, v.object({ id, number }))).toBeUndefined()
  for (const shape of [
    v.object({ id: v.string(), number }),
    v.object({ id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(Infinity)), number }),
    v.object({ id, number: id }),
    v.object({ id }),
  ])
    expect(directOutputGap(spec, schema, shape)).toBeTruthy()
})

it('checks distinct action selectors without allowing an unmapped route to pass', async () => {
  const { auditGitHub } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const { readApiRoutes, readOperationContracts } =
    await import('../../scripts/operation/operation-contracts.tool.ts')
  const routes = [...readApiRoutes()]
    .filter((r) => r.path === '/api/user/repos')
    .map((r) => ({
      ...r,
      handlers: {
        ...r.handlers,
        properties: r.handlers.properties.filter((h) => h.key?.name === 'POST'),
      },
      path: '/api/iam/team-memberships',
    }))
  const ops = readOperationContracts()
    .filter(
      (o) => o.id.startsWith('iam.teamMembership.') && ['grant', 'revoke'].includes(o.action ?? ''),
    )
    .map((o) => ({ ...o, endpoint: 'POST /api/iam/team-memberships' }))
  expect(ops).toHaveLength(2)
  expect((await auditGitHub(routes, ops)).issues.map((x) => x.rule)).toEqual(['unmapped'])
  expect((await auditGitHub(routes, [ops[0], ops[0]])).issues.map((x) => x.rule)).toContain(
    'dispatch',
  )
})

it('stores public contact preferences separately from login email and rejects invalid contact fields', async () => {
  const { userProfileContract: c } =
    await import('../../src/contexts/governance/contracts/iam-profile-user-profile.contract.ts')
  const v = await import('valibot')
  const data = {
    name: 'Ada',
    email: 'public@example.org',
    blog: 'https://example.org',
    twitter_username: 'ada',
    hireable: false,
  }
  expect(v.parse(c.input, data)).toMatchObject({
    details: { publicEmail: data.email, blog: data.blog, twitterUsername: 'ada', hireable: false },
  })
  for (const patch of [
    { email: 'bad' },
    { blog: 'javascript:alert(1)' },
    { hireable: 'yes' },
    { twitter_username: 'a/b' },
    { publicEmail: 'hidden' },
  ])
    expect(v.safeParse(c.input, { ...data, ...patch }).success).toBe(false)
})
it('orders authorized revisions before paging without treating unknown history as a source', async () => {
  const { directoryPage, listRepositoriesContract } =
    await import('../../src/contexts/collaboration/contracts/repository-list-repositories.contract.ts')
  const { listOrganizationRepositoriesContract } =
    await import('../../src/contexts/collaboration/contracts/repository-list-organization-repositories.contract.ts')
  const { parse } = await import('valibot')
  const rows = [
    { name: 'a', fork: true, pushedAt: 100, createdAt: 300, modifiedAt: 200, member: true },
    { name: 'b', fork: false, pushedAt: 300, createdAt: 200, modifiedAt: 100, member: false },
    { name: 'summary' },
  ]
  for (const [type, name] of [
    ['forks', 'a'],
    ['sources', 'b'],
    ['member', 'a'],
  ]) {
    expect(
      directoryPage(
        rows,
        parse(listOrganizationRepositoriesContract.input, { ownerId: 'org', type }),
      ).map((x) => x.name),
    ).toEqual([name])
  }
  for (const [sort, name] of [
    ['created', 'a'],
    ['updated', 'a'],
    ['pushed', 'b'],
  ]) {
    expect(
      directoryPage(
        rows,
        parse(listRepositoriesContract.input, { ownerId: 'owner', sort, per_page: '1' }),
      )[0].name,
    ).toBe(name)
  }
})
it('binds scoped issue fields to replay identity and intersects all selectors', async () => {
  const { issueCreationIdentity } =
    await import('../../src/contexts/collaboration/domain/repository-issue-publication.policy.ts')
  const { matchesIssueFields, listIssuesContract } =
    await import('../../src/contexts/collaboration/contracts/repository-issue-list-issues.contract.ts')
  const { issueCommandInput } =
    await import('../../src/contexts/collaboration/contracts/repository-issue-operation-input.schema.ts')
  const v = await import('valibot')
  const resource = { ownerId: 'user', repositoryId: 'repo' }
  const fields = [
    { field_id: 'priority', value: 'Urgent' },
    { field_id: 'severity', value: 'High' },
  ]
  const body = { requestId: '1', title: 'A', type: 'Task', issue_field_values: fields }
  const created = v.parse(issueCommandInput('create'), { resource, body })
  expect(created).toMatchObject({ issueType: 'Task', issueFields: fields })
  const row = { issueType: 'Task', issueFields: fields }
  expect(issueCreationIdentity('A', row)).not.toEqual(
    issueCreationIdentity('A', { ...row, issueType: 'Other' }),
  )
  const query = {
    scope: { resource, body: {} },
    sort: 'comments',
    type: 'Task',
    issue_field_values: 'priority:Urgent,severity:High',
  }
  const parsed = v.parse(listIssuesContract.input, query)
  expect(matchesIssueFields(row, parsed)).toBe(true)
  expect(matchesIssueFields({ ...row, issueFields: fields.slice(1) }, parsed)).toBe(false)
  expect(matchesIssueFields(row, { type: 'none' })).toBe(false)
  expect(
    v.safeParse(listIssuesContract.input, { ...query, issue_field_values: 'broken' }).success,
  ).toBe(false)
  expect(
    v.safeParse(issueCommandInput('create'), {
      resource,
      body: { ...body, issue_field_values: [fields[0], fields[0]] },
    }).success,
  ).toBe(false)
})
it('requires a disjoint selector for every pair of ownership commands', async () => {
  const { auditGitHub } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const { readApiRoutes, readOperationContracts } =
    await import('../../scripts/operation/operation-contracts.tool.ts')
  const routes = [...readApiRoutes()]
    .filter((r) => r.path === '/api/user/repos')
    .map((r) => ({
      ...r,
      handlers: {
        ...r.handlers,
        properties: r.handlers.properties.filter((h) => h.key?.name === 'POST'),
      },
      path: '/api/account/ownerships',
    }))
  const ops = readOperationContracts()
    .filter((o) => o.file.endsWith('organization-ownership-manage-owners.contract.ts'))
    .map((o) => ({ ...o, endpoint: 'POST /api/account/ownerships' }))
  expect((await auditGitHub(routes, ops)).issues.map((x) => x.rule)).toEqual(['unmapped'])
  expect((await auditGitHub(routes, ops.slice(1))).issues.map((x) => x.rule)).toContain('dispatch')
})
it('projects one stable repository identity across names without manufacturing Git capabilities', async () => {
  const { repositoryIdentity, repositoryOwner } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')

  const request = new Request('https://example.org')
  expect(repositoryOwner(request, 'person-id', 'acme')).toMatchObject({
    type: 'User',
    id: 'person-id',
    node_id: 'User:person-id',
    url: 'https://example.org/api/users/acme',
  })
  expect(
    repositoryOwner(request, 'organization:11111111-1111-4111-8111-111111111111', 'acme'),
  ).toMatchObject({
    type: 'Organization',
    id: 'organization:11111111-1111-4111-8111-111111111111',
    url: 'https://example.org/api/orgs/acme',
  })
  const first = repositoryIdentity(
    'stable',
    repositoryOwner(new Request('https://example.org'), 'person-id', 'acme'),
    'site',
  )
  expect(first).toMatchObject({
    id: 'stable',
    name: 'site',
    owner: { login: 'acme' },
    full_name: 'acme/site',
    html_url: '/acme/site',
    url: '/api/repos/acme/site',
    issues_url: '/api/repos/acme/site/issues{/number}',
    collaborators_url: '/api/repos/acme/site/collaborators{/collaborator}',
  })
  expect(
    repositoryIdentity(
      'stable',
      repositoryOwner(new Request('https://example.org'), 'person-id', 'new'),
      'renamed',
    ).node_id,
  ).toBe(first.node_id)
  expect(first).not.toHaveProperty('clone_url')
})
it('projects comment identity, author and timestamps without fabricating a missing timestamp', async () => {
  const { commentProjection } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/issue/issue-resource.http.server.ts')
  const request = new Request('https://example.org')
  const route = { owner: 'org', repo: 'repo' }
  const row = { authorId: 'author', id: 'comment', body: 'ok', createdAt: 1000 }
  expect(commentProjection(request, route, 3, row, 'alice')).toMatchObject({
    id: 'comment',
    node_id: 'IssueComment:comment',
    user: { id: 'author' },
    created_at: '1970-01-01T00:00:01.000Z',
  })
  expect(() => commentProjection(request, route, 3, { ...row, createdAt: undefined })).toThrow()
})
it('keeps endpoint differences blocking and validates every reference against the pinned specification', async () => {
  const { loadGitHub, routeComparison } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const spec = loadGitHub()
  const { readApiRoutes } = await import('../../scripts/operation/operation-contracts.tool.ts')
  const routes = [...readApiRoutes()]
  for (const [endpoint, comparison] of Object.entries(routeComparison)) {
    expect(routes.some((r) => r.path === endpoint.split(' ')[1])).toBe(true)
    expect(comparison.reason.trim()).not.toBe('')
    for (const ref of comparison.references) {
      const [method, path] = ref.split(' ')
      expect(spec.paths[path]?.[method.toLowerCase()], ref).toBeDefined()
    }
  }
  const path = '/orgs/{org}/teams/{team_slug}/memberships/{username}'
  for (const method of ['put', 'delete']) expect(spec.paths[path]?.[method]).toBeDefined()
  expect(
    routes.some((r) => r.path === '/api/orgs/$org/teams/$team_slug/memberships/$username'),
  ).toBe(true)
})
it('keeps public identities on successful writes and enforces integer references', async () => {
  const v = await import('valibot')
  const { createRepositoryContract: creation } =
    await import('../../src/contexts/collaboration/contracts/repository-create-repository.contract.ts')
  const { readAddressContract: read } =
    await import('../../src/contexts/collaboration/contracts/repository-read-address.contract.ts')
  const { repositoryIdentity, repositoryOwner } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const repository = { id: 'stable', name: 'site' }
  expect(v.safeParse(creation.output, { status: 'ok', repository }).success).toBe(false)
  const resource = {
    status: 'ok',
    ...repositoryIdentity(
      'stable',
      repositoryOwner(new Request('https://example.org'), 'person-id', 'acme'),
      'site',
    ),
  }
  expect(
    v.safeParse(creation.output, {
      ...resource,
      governanceVersion: 0,
      repository,
      homepage: null,
      description: null,
      visibility: 'private',
      pushed_at: '2026-01-01T00:00:00.000Z',
      last_snapshot_at: null,
      has_issues: true,
      has_wiki: true,
      has_projects: true,
      has_discussions: true,
      has_pages: false,
      mirror_url: null,
      size: 0,
      has_downloads: true,
      is_template: false,
      merge_commit_title: 'PR_TITLE',
      merge_commit_message: 'BLANK',
      pull_request_creation_policy: 'all',
      has_pull_requests: true,
      allow_merge_commit: true,
      allow_update_branch: true,
      allow_forking: true,
      open_issues: 0,
      open_issues_count: 0,
      forks: 0,
      forks_count: 0,
      network_count: 0,
      disabled: false,
      license: null,
      language: null,
      watchers: 0,
      watchers_count: 0,
      stargazers_count: 0,
      subscribers_count: 0,
      default_branch: 'main',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
      private: true,
      archived: false,
      fork: false,
    }).success,
  ).toBe(true)
  for (const number of ['1', 0, -1, 1.1, Number.MAX_SAFE_INTEGER + 1])
    expect(v.safeParse(read.output, { ...resource, number }).success).toBe(false)
})
it('requires triage authority and binds initial assignment to the creation receipt', async () => {
  const { issueCreationAccess, issueCreationIdentity, planIssueCreation } =
    await import('../../src/contexts/collaboration/domain/repository-issue-publication.policy.ts')
  const metadata = { initialAssigneeId: 'alice' }
  expect(issueCreationAccess(metadata)).toBe('triage')
  expect(issueCreationIdentity('A', metadata)).not.toEqual(
    issueCreationIdentity('A', { initialAssigneeId: 'bob' }),
  )
  const target = { repositoryId: 'repo', actorId: 'sender', archived: false, id: 'id' }
  const first = planIssueCreation(undefined, target, 'A', metadata, 'key')
  if (first?.kind !== 'create') throw Error('Expected create')
  const { issue } = first.prepare(1, 1000, [])
  const again = planIssueCreation(
    { ...issue, assigneeId: 'bob', collaborationRevision: 3 },
    target,
    'A',
    metadata,
    'key',
  )
  if (again?.kind !== 'replay') throw Error('Expected replay')
  expect(again.result()).toMatchObject({
    assigneeId: 'alice',
    version: 2,
    collaborationRevision: 2,
  })
  expect(
    planIssueCreation(issue, target, 'A', { initialAssigneeId: 'bob' }, 'changed'),
  ).toBeUndefined()
})
it('keeps a repository homepage separate from its public owner address', async () => {
  const { createRepositoryForActor } =
    await import('../../src/contexts/collaboration/application/repository-create-repository.command.ts')
  const { createRepositoryContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-create-repository.contract.ts')
  const { parse, safeParse } = await import('valibot')
  for (const homepage of ['javascript:alert(1)', 'https://user:pass@example.org', 'invalid'])
    expect(safeParse(c.input, { name: 'demo', homepage }).success).toBe(false)
  const homepage = 'https://example.org/info'
  const fields = parse(c.input, { name: 'demo', homepage })
  const result = await createRepositoryForActor(
    'u',
    { ownerId: 'u', ...fields },
    {
      owner: () => Promise.resolve({ owner: { kind: 'User', id: 'u' } }),
      create: ({ repository }) => {
        expect(repository).toMatchObject({ homepage })
        return Promise.resolve({ id: 'r', name: 'demo' })
      },
    },
    { id: 'r', at: 1 },
  )
  expect(result.status).toBe('ok')
})
it('uses the resolved repository owner on named lists and never assigns membership rows to the viewer', async () => {
  const { repositoryOwner, directoryIdentity } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const row = { id: 'r', name: 'demo' }
  expect(
    directoryIdentity(
      row,
      repositoryOwner(new Request('https://example.org'), 'person-id', 'org'),
      undefined,
    ),
  ).toMatchObject({
    full_name: 'org/demo',
    url: '/api/repos/org/demo',
    private: true,
    description: null,
    homepage: null,
  })
  expect(
    directoryIdentity(
      row,
      repositoryOwner(new Request('https://example.org'), 'person-id', 'viewer'),
      'member',
    ),
  ).not.toHaveProperty('full_name')
  expect(
    directoryIdentity(
      { ...row, visibility: { visible: true } },
      repositoryOwner(new Request('https://example.org'), 'person-id', 'org'),
      'all',
    ),
  ).toMatchObject({
    private: false,
  })
  expect(
    directoryIdentity(
      { ...row, visibility: { visible: true, kind: 'internal' } },
      repositoryOwner(new Request('https://example.org'), 'person-id', 'org'),
      'all',
    ),
  ).toMatchObject({ private: true })
})

it('retires duplicate summary, lifecycle and presence endpoints only with validated source functions', async () => {
  const { readApiRoutes, readOperationContracts, inspectOperationWiring } =
    await import('../../scripts/operation/operation-contracts.tool.ts')
  const routes = [...readApiRoutes()]
  const operations = readOperationContracts()
  for (const [path, ids] of [
    ['iam/memberships', ['iam.member.add', 'iam.member.remove', 'iam.member.setVisibility']],
    ['iam/team-memberships', ['iam.teamMembership.grant', 'iam.teamMembership.revoke']],
    ['directory/accounts', ['account.directory.listMine']],
    ['directory/account', ['account.directory.read']],
    ['projects/boards', ['project.project.listOwned', 'project.project.create']],
    ['account/locale', ['account.profile.setInterfaceLocale']],
    ['projects/summary', ['project.project.readPublicSummary']],
    ['repository/summary', ['repository.readPublicRepositorySummary']],
    [
      'projects/settings',
      [
        'project.project.close',
        'project.project.reopen',
        'project.project.delete',
        'project.project.rename',
      ],
    ],
    ['account/status', ['account.profileStatus.set', 'account.profileStatus.clear']],
  ] as const) {
    expect(
      routes.some((route) => route.path === '/api/' + path),
      path,
    ).toBe(false)
    for (const id of ids) {
      const operation = operations.find((o) => o.id === id)
      if (!operation) throw Error('Missing operation ' + id)
      expect(operation.endpoint, id).toBeUndefined()
      inspectOperationWiring(operation)
    }
  }
})
it('keeps the public project boundary title-only, with a bounded owner-local number', async () => {
  const { readPublicContainerContract: c } =
    await import('../../src/contexts/collaboration/contracts/project-read-public-container.contract.ts')
  const { readPublicContainerContract: r } =
    await import('../../src/contexts/collaboration/contracts/repository-read-public-container.contract.ts')
  const { parse, safeParse } = await import('valibot')
  for (const number of ['0', '-1', '1.2', '2147483648'])
    expect(safeParse(c.input, { ownerId: 'owner', number }).success).toBe(false)
  expect(safeParse(c.input, { ownerId: 'owner', number: '2147483647' }).success).toBe(true)
  for (const contract of [c, r]) {
    expect(
      parse(contract.output, {
        status: 'ok',
        container: { title: 'Public', members: ['private'], id: 'private' },
      }),
    ).toEqual({ status: 'ok', container: { title: 'Public' } })
    expect(
      parse(contract.output, { status: 'not-found', container: { title: 'private' } }),
    ).toEqual({ status: 'not-found' })
  }
})

it('rejects mixed governance intents before actor dispatch and never infers account deletion', async () => {
  const v = await import('valibot')
  const { manageOwnersContract: owners } =
    await import('../../src/contexts/governance/contracts/organization-ownership-manage-owners.contract.ts')
  const { manageTeamsContract: teams } =
    await import('../../src/contexts/governance/contracts/organization-team-manage-teams.contract.ts')
  const { changeOwnerEligibilityContract: members } =
    await import('../../src/contexts/governance/contracts/organization-membership-change-owner-eligibility.contract.ts')
  const { changeTeamMembershipContract: roster } =
    await import('../../src/contexts/governance/contracts/organization-membership-change-team-membership.contract.ts')
  const { manageAccessContract: access } =
    await import('../../src/contexts/collaboration/contracts/repository-access-manage-access.contract.ts')
  const { deleteProfileContract: erase } =
    await import('../../src/contexts/governance/contracts/iam-profile-delete-profile.contract.ts')
  const uuid = '11111111-1111-4111-8111-111111111111'
  const accountId = 'organization:' + uuid
  const teamId = accountId + '/' + uuid
  const scope = { accountId, expectedVersion: 1 }
  for (const [contract, command, foreign] of [
    [owners, { ...scope, action: 'grant', userId: 'alice' }, { teamId }],
    [teams, { ...scope, action: 'delete', teamId }, { userId: 'alice' }],
    [members, { ...scope, action: 'add-member', userId: 'alice' }, { visible: true }],
    [roster, { ...scope, action: 'grant', teamId, userId: 'alice' }, { visible: true }],
    [
      access,
      { action: 'inspect-direct', ownerId: accountId, repositoryId: 'repo' },
      { organizationId: accountId },
    ],
    [erase, { confirm: true, expectedSubject: 'alice' }, { action: 'rename' }],
  ] as const) {
    expect(v.safeParse(contract.input, command).success).toBe(true)
    expect
      .soft(
        v.safeParse(contract.input, { ...command, ...foreign }).success,
        JSON.stringify(command),
      )
      .toBe(false)
  }
  for (const confirm of [false, 1, 'true', undefined])
    expect(v.safeParse(erase.input, { confirm }).success).toBe(false)
})

it('separates organization affiliation, local team lifecycle and enterprise links', async () => {
  const { safeParse } = await import('valibot')
  const {
    manageTeamsContract: { input },
  } =
    await import('../../src/contexts/governance/contracts/organization-team-manage-teams.contract.ts')
  const uuid = '12345678-1111-4111-8111-111111111111'
  const org = 'organization:' + uuid,
    enterprise = 'enterprise:' + uuid
  const teamId = org + '/' + uuid,
    remote = enterprise + '/' + uuid
  const scope = { accountId: org, expectedVersion: 1 }
  for (const command of [
    { action: 'link', teamId: remote },
    { action: 'delete', teamId },
    { action: 'affiliate', enterpriseId: enterprise },
  ])
    expect(safeParse(input, { ...scope, ...command }).success).toBe(true)
  for (const command of [
    { action: 'link', teamId },
    { action: 'delete', teamId: remote },
    { action: 'affiliate', enterpriseId: org },
    { action: 'set-parent', teamId, parentTeamId: remote },
    { action: 'detach', accountId: enterprise, enterpriseId: enterprise },
  ])
    expect.soft(safeParse(input, { ...scope, ...command }).success, command.action).toBe(false)
})
it('binds erasure to the explicitly confirmed current principal before provider cleanup', async () => {
  const { safeParse } = await import('valibot')
  const { deleteProfileContract: c } =
    await import('../../src/contexts/governance/contracts/iam-profile-delete-profile.contract.ts')
  expect(safeParse(c.input, { confirm: true }).success).toBe(false)
  expect(safeParse(c.input, { confirm: true, expectedSubject: 'alice' }).success).toBe(true)
})

it('uses the same authenticated user resource on PATCH and GET and rejects wrapped receipts', async () => {
  const { readCurrentUserContract: read } =
    await import('../../src/contexts/governance/contracts/iam-profile-read-current-user.contract.ts')
  const { userProfileContract: write } =
    await import('../../src/contexts/governance/contracts/iam-profile-user-profile.contract.ts')
  const { publicUserIdentity } =
    await import('../../src/contexts/governance/contracts/organization-membership-rest.schema.ts')
  const { safeParse } = await import('valibot')
  const user = {
    ...publicUserIdentity(new Request('https://example.org'), 'alice', 'u'),
    status: 'ok',
    name: 'Alice',
    followers: 3,
    following: 2,
    public_repos: 4,
    owned_private_repos: 2,
    collaborators: 2,
    total_private_repos: 5,
    two_factor_authentication: true,
    disk_usage: 12,
    private_gists: 3,
    public_gists: 1,
    updated_at: '2026-02-01T00:00:00.000Z',
    created_at: '2026-01-01T00:00:00.000Z',
    email: null,
    blog: null,
    twitter_username: null,
    hireable: null,
    bio: null,
    company: null,
    location: null,
  }
  for (const schema of [read.output, write.output]) {
    expect(safeParse(schema, user).output).toEqual(user)
    for (const value of [-1, 1.5, '1', undefined])
      expect(safeParse(schema, { ...user, public_repos: value }).success).toBe(false)
    expect(safeParse(schema, { status: 'ok', user: { name: 'Alice', id: 'u' } }).success).toBe(
      false,
    )
  }
})

it('keeps internal account, team and access commands off the public REST surface', async () => {
  const { readApiRoutes } = await import('../../scripts/operation/operation-contracts.tool.ts')
  const publicPaths = new Set([...readApiRoutes()].map((r) => r.path))
  for (const path of [
    'account/deletion',
    'account/teams',
    'account/ownerships',
    'repository/access',
  ])
    expect(publicPaths.has('/api/' + path)).toBe(false)
})

it('binds publication to its independent version and never accepts mixed selectors', async () => {
  const { repositoryPatch } =
    await import('../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts')
  const { manageRepositoryContract } =
    await import('../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts')
  const { parse } = await import('valibot')
  const command = (body: object) =>
    parse(manageRepositoryContract.input, { id: 'repo', ...repositoryPatch(body) })
  for (const body of [
    { private: false },
    { visibility: 'public' },
    { private: false, visibility: 'public' },
  ])
    expect(command({ ...body, visibilityVersion: 0 })).toMatchObject({
      action: 'publish',
      visible: true,
      visibilityVersion: 0,
    })
  expect(command({ private: true, visibilityVersion: 1 })).toMatchObject({
    action: 'publish',
    visible: false,
  })
  for (const body of [
    { private: true, visibility: 'public' },
    { visibility: 'internal' },
    { private: true, name: 'x' },
    { private: true, subject: 'other' },
    { private: true, visibilityVersion: -1 },
    { private: false, visibilityVersion: 0.5 },
  ])
    expect(() => repositoryPatch({ visibilityVersion: 1, ...body })).toThrow()
  expect(() => repositoryPatch({ private: false })).toThrow()
})
it('projects only authorized activity and never represents summary access as a full history', async () => {
  const { repositoryState } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const row = {
    archived: true,
    visibility: { visible: false, version: 3 },
    description: 'notes',
    createdAt: 1000,
    modifiedAt: 2000,
    pushedAt: 3000,
    fork: true,
  }
  expect(repositoryState(row)).toMatchObject({
    archived: true,
    private: true,
    visibility: 'private',
    visibilityVersion: 3,
    description: 'notes',
    homepage: null,
    created_at: '1970-01-01T00:00:01.000Z',
    updated_at: '1970-01-01T00:00:02.000Z',
    pushed_at: '1970-01-01T00:00:03.000Z',
    fork: true,
  })
  const summary = repositoryState({ ...row, summaryOnly: true })
  for (const key of ['created_at', 'updated_at', 'pushed_at', 'fork', 'visibilityVersion'])
    expect(summary).not.toHaveProperty(key)
})
it('binds initial workflow, parent, milestone and label choices to Issue authority and replay identity', async () => {
  const { parse, safeParse } = await import('valibot')
  const { issueCommandInput } =
    await import('../../src/contexts/collaboration/contracts/repository-issue-operation-input.schema.ts')
  const { issueCreationAccess, issueCreationIdentity } =
    await import('../../src/contexts/collaboration/domain/repository-issue-publication.policy.ts')
  const resource = { ownerId: 'alice', repositoryId: 'repo' }
  const schema = issueCommandInput('create')
  const body = {
    requestId: 'r',
    title: 'Launch',
    status: 'In progress',
    parent_issue_id: 'parent',
    milestone: 2,
    labels: ['Ops'],
  }
  const cmd = parse(schema, { resource, body })
  expect(cmd).toMatchObject({
    workflowStatus: 'In progress',
    parentIssueId: 'parent',
    initialMilestone: 2,
    initialLabels: ['Ops'],
  })
  expect(issueCreationAccess({ parentIssueId: 'p' })).toBe('triage')
  for (const change of [
    { initialMilestone: 1 },
    { initialLabels: ['ops'] },
    { workflowStatus: 'Todo' as const },
    { parentIssueId: 'p' },
  ])
    expect(issueCreationIdentity('Launch', change)).not.toEqual(issueCreationIdentity('Launch', {}))
  for (const patch of [
    { status: 'Done' },
    { parent_issue_id: 42 },
    { parent_issue_id: 'x/y' },
    { milestone: 0 },
    { milestone: 1.1 },
    { labels: ['one', 'ONE'] },
    { labels: [''] },
  ])
    expect(safeParse(schema, { resource, body: { ...body, ...patch } }).success).toBe(false)
})

it('uses the authorized document branch in directory and detail without exposing summary history', async () => {
  const { repositoryOwner, directoryIdentity, repositoryState } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const row = {
    id: 'r',
    name: 'site',
    defaultBranch: 'review',
    openWork: 3,
    fork: true,
    createdAt: 1000,
    pushedAt: 0,
    visibility: { visible: false, kind: 'internal', version: 2 },
  }
  for (const project of [
    (r: typeof row) =>
      directoryIdentity(r, repositoryOwner(new Request('https://example.org'), 'person-id', 'org')),
    repositoryState,
  ]) {
    const full = project(row)
    expect(full).toMatchObject({
      default_branch: 'review',
      has_issues: true,
      has_wiki: true,
      has_projects: true,
      has_discussions: true,
      has_pages: false,
      mirror_url: null,
      license: null,
      disabled: false,
      has_downloads: true,
      is_template: false,
      merge_commit_title: 'PR_TITLE',
      merge_commit_message: 'BLANK',
      pull_request_creation_policy: 'all',
      has_pull_requests: true,
      allow_merge_commit: true,
      allow_update_branch: true,
      allow_forking: true,
      open_issues: 3,
      open_issues_count: 3,
      private: true,
      visibility: 'internal',
      fork: true,
      created_at: '1970-01-01T00:00:01.000Z',
      pushed_at: '1970-01-01T00:00:00.000Z',
    })
    const limited = { ...row, summaryOnly: true }
    for (const key of [
      'default_branch',
      'open_issues',
      'open_issues_count',
      'created_at',
      'updated_at',
      'pushed_at',
      'fork',
      'visibilityVersion',
    ])
      expect(project(limited)).not.toHaveProperty(key)
  }
})

it('versions governed issue fields without granting them to an author who can only edit text', async () => {
  const { editIssueContent } =
    await import('../../src/contexts/collaboration/domain/repository-issue.aggregate.ts')
  const before = {
    createdBy: 'author',
    title: 'A',
    body: 'B',
    contentRevision: 3,
    workflowStatus: 'Todo' as const,
  }
  const edit = {
    action: 'edit' as const,
    title: 'A',
    body: 'B',
    expectedContentRevision: 3,
    workflowStatus: 'In review' as const,
    issueType: 'Risk',
    issueFields: [{ field_id: 'priority', value: 2 }],
  }
  expect(editIssueContent(before, 'author', false, edit).status).toBe('forbidden')
  expect(editIssueContent(before, 'writer', true, edit)).toMatchObject({
    status: 'ok',
    contentRevision: 4,
    metadataChanged: true,
  })
  expect(
    editIssueContent({ ...before, ...edit, contentRevision: 4 }, 'writer', true, edit).status,
  ).toBe('conflict')
  expect(editIssueContent({ ...before, ...edit }, 'writer', true, edit)).toMatchObject({
    status: 'ok',
    contentRevision: 3,
    metadataChanged: false,
  })
})

it('requires an organization address on creation and on every organization directory row', async () => {
  const { createOrganizationRepositoryContract: create } =
    await import('../../src/contexts/collaboration/contracts/repository-create-organization-repository.contract.ts')
  const { listOrganizationRepositoriesContract: list } =
    await import('../../src/contexts/collaboration/contracts/repository-list-organization-repositories.contract.ts')
  const { repositoryIdentity, repositoryOwner } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const { safeParse } = await import('valibot')
  const row = {
    id: 'r',
    name: 'site',
    governanceVersion: 0,
    node_id: 'Repository:r',
    has_issues: true,
    has_wiki: true,
    has_projects: true,
    has_discussions: true,
    has_pages: false,
    mirror_url: null,
    size: 0,
    has_downloads: true,
    is_template: false,
    merge_commit_title: 'PR_TITLE',
    merge_commit_message: 'BLANK',
    pull_request_creation_policy: 'all',
    has_pull_requests: true,
    allow_merge_commit: true,
    allow_update_branch: true,
    allow_forking: true,
    open_issues: 0,
    open_issues_count: 0,
    forks: 0,
    forks_count: 0,
    network_count: 0,
    disabled: false,
    license: null,
    language: null,
    watchers: 0,
    watchers_count: 0,
    stargazers_count: 0,
    subscribers_count: 0,
    visibility: 'private',
    private: true,
    archived: false,
    fork: false,
    description: null,
    homepage: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    pushed_at: '2026-01-01T00:00:00.000Z',
    last_snapshot_at: null,
    default_branch: 'main',
  }
  const { organizationOwnerIdentity } =
    await import('../../src/contexts/governance/contracts/organization-public.api.ts')
  const identity = repositoryIdentity(
    'r',
    repositoryOwner(new Request('https://example.org'), 'person-id', 'org'),
    'site',
  )
  const owner = organizationOwnerIdentity(new Request('https://example.org'), 'org-id', 'org')
  expect(safeParse(list.output, [{ ...row, ...identity }]).success).toBe(false)
  for (const named of [false, true]) {
    const item = { ...row, ...(named && { ...identity, owner }) }
    expect(safeParse(list.output, [item]).success).toBe(named)
    expect(
      safeParse(create.output, { ...item, status: 'ok', repository: { id: 'r', name: 'site' } })
        .success,
    ).toBe(named)
  }
})

it('rejects ambiguous classification and duplicate closure while preserving immutable issue IDs', async () => {
  const { updateIssueContract: c } =
    await import('../../src/contexts/collaboration/contracts/repository-issue-update-issue.contract.ts')
  const { safeParse } = await import('valibot')
  const parse = (fields: object) =>
    safeParse(c.input, {
      resource: { ownerId: 'org', repositoryId: 'repo', issueNumber: '3' },
      body: { expectedVersion: 1, ...fields },
    })
  expect(parse({ labels: [], milestone: null }).output).toMatchObject({
    action: 'classify',
    labels: [],
    milestone: null,
  })
  const duplicate = { state: 'closed', state_reason: 'duplicate', duplicate_issue_id: 'stable' }
  expect(parse(duplicate).output).toMatchObject({ action: 'close', duplicateIssueId: 'stable' })
  for (const body of [
    { ...duplicate, duplicate_issue_id: 1 },
    { ...duplicate, state_reason: 'completed' },
    { labels: ['A', 'a'] },
    { milestone: 0 },
    { labels: [], state: 'open' },
    { labels: [], assignee: 'a' },
  ])
    expect(parse(body).success).toBe(false)
})

it('requires owner settings version, separates feature changes from publication, and disables new work without erasing history', async () => {
  const { repositoryPatch } =
    await import('../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts')
  const { repositoryState } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const { mayWriteWiki } =
    await import('../../src/contexts/collaboration/domain/repository-wiki.aggregate.ts')
  const { canLinkRepository } =
    await import('../../src/contexts/collaboration/domain/project-repository-link.vo.ts')
  const flags = { has_issues: false, has_wiki: false, has_discussions: false, has_projects: false }
  const row = {
    ownerId: 'a',
    features: { issues: false, wiki: false, discussions: false, projects: false },
    governanceVersion: 3,
  }
  expect(repositoryState(row)).toMatchObject({ ...flags, governanceVersion: 3 })
  expect(repositoryState({ ...row, summaryOnly: true })).not.toHaveProperty('governanceVersion')
  expect(mayWriteWiki(row)).toBe(false)
  expect(canLinkRepository('a', row)).toBe(false)
  for (const fields of [
    flags,
    { ...flags, archived: true, expectedVersion: 3 },
    { ...flags, private: true, visibilityVersion: 1 },
    { has_issues: 'false', expectedVersion: 3 },
  ])
    expect(() => repositoryPatch(fields)).toThrow()
  expect(repositoryPatch({ ...flags, expectedVersion: 3 })).toMatchObject({
    ...flags,
    expectedVersion: 3,
  })
})

it('requires authorized history for detail and mutation rereads while preserving summary redaction', async () => {
  const { readAddressContract } =
    await import('../../src/contexts/collaboration/contracts/repository-read-address.contract.ts')
  const { manageRepositoryContract } =
    await import('../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts')
  const { repositoryIdentity, repositoryOwner, repositoryState } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const { safeParse } = await import('valibot')
  const row = {
    createdAt: 0,
    modifiedAt: 1,
    historyLoaded: true,
    versionStartedAt: 0,
    retainedBytes: 1025,
    defaultBranch: 'main',
    fork: false,
    openWork: 0,
    forkCount: 3,
    networkCount: 5,
    language: 'JSON',
    stars: 0,
    subscribers: 0,
  }
  const resource = {
    status: 'ok',
    ...repositoryIdentity(
      'r',
      repositoryOwner(new Request('https://example.org'), 'person', 'alice'),
      'demo',
    ),
  }
  for (const contract of [readAddressContract, manageRepositoryContract]) {
    const full = { ...resource, ...repositoryState(row) }
    expect(safeParse(contract.output, full).success).toBe(true)
    expect(
      safeParse(contract.output, { ...resource, ...repositoryState({ ...row, summaryOnly: true }) })
        .success,
    ).toBe(false)
    for (const key of [
      'fork',
      'default_branch',
      'created_at',
      'updated_at',
      'pushed_at',
      'open_issues',
      'open_issues_count',
      'network_count',
      'language',
      'license',
      'disabled',
      'size',
    ])
      expect(safeParse(contract.output, { ...full, [key]: undefined }).success).toBe(false)
  }
})
it('measures UTF-8 data bytes without counting external references or inherited object names', async () => {
  const { snapshotLanguages } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  expect(
    snapshotLanguages([
      { kind: 'file' },
      { kind: 'wiki' },
      { kind: 'data', resourceId: 'plan.md', content: '案場' },
      { kind: 'data', resourceId: 'costs', format: 'object', content: '{}' },
      { kind: 'data', resourceId: 'old.JSON', content: '[]' },
      { kind: 'data', resourceId: 'record.__proto__', content: 'a' },
    ]),
  ).toEqual({ Markdown: 6, JSON: 4, Text: 1 })
})

it('distinguishes stars from eligible subscriptions and withholds both on summaries', async () => {
  const { repositoryDetail, repositoryState } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const row = {
    createdAt: 0,
    modifiedAt: 1,
    historyLoaded: true,
    versionStartedAt: 0,
    retainedBytes: 1025,
    defaultBranch: 'main',
    fork: false,
    openWork: 0,
    forkCount: 3,
    networkCount: 5,
    language: 'JSON',
    stars: 7,
    subscribers: 2,
  }
  expect(repositoryDetail(row)).toMatchObject({
    pushed_at: '1970-01-01T00:00:00.000Z',
    last_snapshot_at: null,
    size: 2,
    watchers: 7,
    watchers_count: 7,
    forks: 3,
    forks_count: 3,
    network_count: 5,
    language: 'JSON',
    license: null,
    disabled: false,
    stargazers_count: 7,
    subscribers_count: 2,
  })
  expect(repositoryDetail({ ...row, summaryOnly: true })).toBeUndefined()
  expect(repositoryDetail({ ...row, versionStartedAt: undefined })).toBeUndefined()
  expect(repositoryDetail({ ...row, pushedAt: 5000 })).toMatchObject({
    pushed_at: '1970-01-01T00:00:05.000Z',
    last_snapshot_at: '1970-01-01T00:00:05.000Z',
  })
  expect(repositoryDetail({ ...row, historyLoaded: false })).toBeUndefined()
  for (const field of [
    'watchers',
    'watchers_count',
    'stargazers_count',
    'subscribers_count',
    'network_count',
    'language',
    'size',
  ])
    expect(repositoryState({ ...row, summaryOnly: true })).not.toHaveProperty(field)
})

it('binds document PUT and DELETE to the path and requires an observed head for deletion', async () => {
  const { putContentContract: put } =
    await import('../../src/contexts/collaboration/contracts/repository-version-control-put-content.contract.ts')
  const { deleteContentContract: del } =
    await import('../../src/contexts/collaboration/contracts/repository-version-control-delete-content.contract.ts')
  const { safeParse } = await import('valibot')
  const common = {
    ownerId: 'owner',
    repositoryId: '616331d4-2df7-41d7-934e-5c64dc59bdb9',
    resourceId: 'guide',
    subject: 'member',
    requestId: '616331d4-2df7-41d7-934e-5c64dc59bdb8',
    branch: 'main',
    message: 'record',
    expectedHeadCommitId: 'before',
  }
  expect(safeParse(put.input, { ...common, content: 'hello' }).success).toBe(true)
  expect(safeParse(del.input, common).success).toBe(true)
  expect(safeParse(put.input, { ...common, content: null }).success).toBe(false)
  for (const patch of [
    { expectedHeadCommitId: null },
    { content: 'x' },
    { action: 'push' },
    { resourceId: '../other' },
  ])
    expect(safeParse(del.input, { ...common, ...patch }).success).toBe(false)
})
it('binds maintainer changes to author consent and preserves omitted consent', async () => {
  const { createPullContract } =
    await import('../../src/contexts/collaboration/contracts/repository-version-control-create-pull.contract.ts')
  const { parse } = await import('valibot')
  const value = parse(createPullContract.input, {
    ownerId: 'owner',
    repositoryId: '616331d4-2df7-41d7-934e-5c64dc59bdb9',
    subject: 'author',
    requestId: '616331d4-2df7-41d7-934e-5c64dc59bdb8',
    base: 'main',
    head: 'other',
    expectedBaseCommitId: 'a',
    expectedHeadCommitId: 'b',
    title: 'Request',
    maintainer_can_modify: false,
  })
  expect(value).toMatchObject({ maintainer_can_modify: false })
})
it('requires complete disjoint action coverage even for non-direct routes and keeps mapping failures', async () => {
  const { auditGitHub, routeComparison } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const { readApiRoutes, readOperationContracts } =
    await import('../../scripts/operation/operation-contracts.tool.ts')
  const operations = readOperationContracts()
  const routes = [...readApiRoutes()]
  const result = await auditGitHub(routes, operations)
  for (const row of result.issues.filter((x) => x.rule === 'unmapped'))
    expect(routeComparison[row.endpoint]?.reason).toBeTruthy()
  for (const path of [
    '/api/repos/$owner/$repo/version-control',
    '/api/finance/claims',
    '/api/knowledge/entries',
    '/api/automation/follow-ups',
    '/api/content/announcements',
  ]) {
    const endpoint = 'POST ' + path
    const candidates = operations.filter((o) => o.endpoint === endpoint)
    const selected = routes.filter((r) => r.path === path)
    expect(candidates.length).toBeGreaterThan(1)
    expect(result.issues.filter((i) => i.endpoint === endpoint).map((i) => i.rule)).toEqual([
      'unmapped',
    ])
    for (const bad of [candidates.slice(1), [...candidates.slice(1), candidates[1]]]) {
      const audit = await auditGitHub(selected, bad)
      expect(audit.issues.some((i) => i.rule === 'dispatch')).toBe(true)
    }
  }
})
it('projects retained document identities and commit links independently of replay', async () => {
  const { contentReceipt } =
    await import('../../src/contexts/collaboration/contracts/repository-version-resource.schema.ts')
  const receipt = contentReceipt({ owner: 'alice', repo: 'Q 1', path: 'guide' }, 'revision', '文件')
  expect(receipt).toMatchObject({
    commitId: 'revision',
    content: {
      name: 'guide',
      path: 'guide',
      sha: 'revision',
      size: 6,
      url: '/api/repos/alice/Q%201/contents/guide?ref=revision',
    },
    commit: { sha: 'revision', url: '/api/repos/alice/Q%201/commits/revision' },
  })
  expect(
    contentReceipt({ owner: 'alice', repo: 'Q 1', path: 'guide' }, 'removed', null).content,
  ).toBeNull()
})
it('preserves workflow revision, status and actor filters and derives public run links', async () => {
  const { runInput, runProjection } =
    await import('../../src/contexts/collaboration/contracts/repository-action-run.schema.ts')
  const { parse, safeParse } = await import('valibot')
  const filters = { actor: 'alice', head_sha: 'rev', status: 'success' }
  const resource = { ownerId: 'a', repositoryId: 'b' }
  expect(parse(runInput(false), { resource, ...filters })).toMatchObject(filters)
  expect(safeParse(runInput(false), { resource, status: 'fake' }).success).toBe(false)
  const run = {
    workflow: 'snapshot-inventory' as const,
    runNumber: 12,
    trigger: { id: 'x', ref: 'main', commitId: 'rev', type: 'issue.closed', occurredAt: 0 },
    attempts: [{ number: 1, queuedAt: 0, completedAt: 12, status: 'completed' }],
  }
  expect(runProjection({ owner: 'alice', repo: 'A B' }, run)).toMatchObject({
    id: 'x',
    run_number: 12,
    head_sha: 'rev',
    head_branch: 'main',
    event: 'issues',
    url: '/api/repos/alice/A%20B/actions/runs/x',
    workflow_url: '/api/repos/alice/A%20B/actions/workflows/snapshot-inventory',
    updated_at: '1970-01-01T00:00:00.012Z',
  })
})

it('excludes only software transport fields from known repository projections while requiring business facts', async () => {
  const { directOutputGap, outputGap, loadGitHub } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const v = await import('valibot')
  const spec = loadGitHub()
  const schema = {
    type: 'object',
    required: ['name', 'full_name', 'owner', 'clone_url', 'git_refs_url', 'visibility'],
    properties: {
      name: { type: 'string' },
      full_name: { type: 'string' },
      owner: { type: 'object', properties: {} },
      clone_url: { type: 'string' },
      git_refs_url: { type: 'string' },
      visibility: { type: 'string' },
    },
  }
  const shape = v.object({
    name: v.string(),
    full_name: v.string(),
    owner: v.object({}),
    visibility: v.string(),
  })
  expect(outputGap(spec, schema, shape)).toContain('clone_url')
  expect(directOutputGap(spec, schema, shape)).toBeUndefined()
  expect(directOutputGap(spec, schema, v.omit(shape, ['visibility']))).toContain('visibility')
  expect(
    directOutputGap(spec, schema, v.object({ ...shape.entries, clone_url: v.number() })),
  ).toContain('clone_url')
  expect(
    directOutputGap(
      spec,
      { type: 'object', required: ['clone_url'], properties: { clone_url: { type: 'string' } } },
      v.object({}),
    ),
  ).toContain('clone_url')
})

it('separates explicitly mapped non-GitHub endpoints without hiding missing dispatch or new routes', async () => {
  const { classifyReferenceFindings } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const mapped = {
    rule: 'unmapped',
    endpoint: 'POST /api/firebase-session',
    file: 'route.ts',
    detail: 'provider protocol',
    scope: 'integration',
  }
  const unknown = { ...mapped, endpoint: 'POST /api/firebase-session/new' }
  const dispatch = { ...mapped, rule: 'dispatch' }
  const other = { ...mapped, rule: 'response' }
  expect(classifyReferenceFindings([mapped, unknown, dispatch, other], false)).toEqual({
    blocking: [mapped, unknown, dispatch, other],
    referenceOnly: [],
  })
  expect(classifyReferenceFindings([mapped, unknown, dispatch, other], true)).toEqual({
    blocking: [unknown, dispatch, other],
    referenceOnly: [mapped],
  })
})

it('validates event payloads against the named GitHub event and rejects mismatched discriminators', async () => {
  const { directOutputGap, loadGitHub, outputGap } =
    await import('../../scripts/operation/operation-openapi.tool.ts')
  const { activity } =
    await import('../../src/contexts/collaboration/contracts/repository-relation.schema.ts')
  const v = await import('valibot')
  const spec = loadGitHub()
  const event = spec.components.schemas.event
  if (!event) throw Error('Missing event schema')
  expect(outputGap(spec, event, activity)).toBeTruthy()
  expect(directOutputGap(spec, event, activity)).toBeUndefined()
  const push = activity.options[0].entries
  for (const type of [v.string(), v.literal('OtherEvent'), v.literal('IssuesEvent')]) {
    expect(directOutputGap(spec, event, v.object({ ...push, type }))).toBeTruthy()
  }
  expect(directOutputGap(spec, event, v.object({ ...push, payload: v.object({}) }))).toBeTruthy()
})

it('checks site policy assertions before creation and routes versioned settings independently', async () => {
  const { createRepositoryContract } =
    await import('../../src/contexts/collaboration/contracts/repository-create-repository.contract.ts')
  const { repositoryPatch, manageRepositoryContract } =
    await import('../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts')
  const v = await import('valibot')
  const name = 'Site'
  expect(
    v.parse(createRepositoryContract.input, { name, has_downloads: false, is_template: true }),
  ).toMatchObject({ has_downloads: false, is_template: true })
  expect(
    v.safeParse(createRepositoryContract.input, {
      name,
      auto_init: false,
      has_downloads: true,
      allow_auto_merge: false,
    }).success,
  ).toBe(true)
  for (const field of [
    { team_id: 1 },
    { hash_algorithm: 'sha256' },
    { gitignore_template: 'Node' },
    { allow_auto_merge: true },
    { has_downloads: 'false' },
    { is_template: 1 },
    { auto_init: true },
  ]) {
    expect(v.safeParse(createRepositoryContract.input, { name, ...field }).success).toBe(false)
  }
  const requestId = 'ccceef41-4b32-49a2-a93a-950333e27aa7'
  const read = (body: object) =>
    v.parse(manageRepositoryContract.input, {
      ...repositoryPatch({ ...body, requestId }),
      id: 'site',
    })
  expect(read({ is_template: true, expectedVersion: 1 })).toMatchObject({
    action: 'set-template',
    enabled: true,
  })
  expect(read({ default_branch: 'draft', expectedHeadCommitId: 'a' })).toMatchObject({
    action: 'set-default-branch',
    branch: 'draft',
  })
  expect(() =>
    read({ is_template: true, expectedVersion: 1, description: 'also changing metadata' }),
  ).toThrow()
  expect(() => read({ default_branch: 'draft' })).toThrow()
})

it('links published downloads to the authorized release collection without a shadow route', async () => {
  const { readApiRoutes } = await import('../../scripts/operation/operation-contracts.tool.ts')
  const { repositoryIdentity, repositoryOwner } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const owner = repositoryOwner(new Request('https://example.org'), 'uid', 'alice')
  const repo = repositoryIdentity('repo', owner, 'work')
  expect(repo.downloads_url).toBe('/api/repos/alice/work/releases')
  const paths = [...readApiRoutes()].map((r) => r.path)
  expect(paths).toContain('/api/repos/$owner/$repo/releases')
  expect(paths).not.toContain('/api/repos/$owner/$repo/downloads')
})

it('rejects blank and oversized public identifiers without coercing opaque keys', async () => {
  const v = await import('valibot')
  const { repositoryProjectionFields, repositoryIdentityFields } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const { publicUser, organizationOwner } =
    await import('../../src/contexts/governance/contracts/organization-membership-rest.schema.ts')
  for (const [schema, max] of [
    [repositoryProjectionFields.id, 1500],
    [repositoryIdentityFields.id, 1500],
    [publicUser.entries.id, 128],
    [organizationOwner.entries.id, 128],
  ] as const) {
    for (const invalid of ['', '  ', 'x'.repeat(max + 1), 42])
      expect(v.is(schema, invalid)).toBe(false)
    expect(v.parse(schema, '0'.repeat(max))).toBe('0'.repeat(max))
  }
})
it('reports event variants and the selected stargazer representation without phantom omissions', async () => {
  const { auditGitHub } = await import('../../scripts/operation/operation-openapi.tool.ts')
  const { readApiRoutes, readOperationContracts } =
    await import('../../scripts/operation/operation-contracts.tool.ts')
  const { fields } = await auditGitHub([...readApiRoutes()], readOperationContracts())
  for (const name of ['events', 'stargazers']) {
    const rows = fields.filter((x) => x.endpoint === 'GET /api/repos/$owner/$repo/' + name)
    expect(rows.filter((x) => x.gap === 'missing')).toEqual([])
    expect(rows.some((x) => x.gap.includes('expected integer'))).toBe(true)
  }
})

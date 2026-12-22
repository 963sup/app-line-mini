import { expect, it, vi } from 'vitest'
import {
  listIssueComments,
  listIssues,
  readIssue,
} from '../../src/contexts/collaboration/adapters/inbound/http/repository/issue/read-issue-resource.http.server.ts'
import { updateIssue } from '../../src/contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts'

vi.mock('../../src/bootstrap/bootstrap-public.server.ts', () => ({
  withPrincipal: (
    _request: Request,
    input: unknown,
    invoke: (actor: object, data: unknown) => unknown,
  ) => invoke({ subject: 'person' }, input),
}))
vi.mock('../../src/bootstrap/operations/account/account-public.server.ts', () => ({
  publicUsernamesForActor: vi.fn(() => Promise.resolve(new Map([['u', 'alice']]))),
  resolveUsernameForActor: (_actor: unknown, { username }: { username: string }) =>
    username === 'alice'
      ? { status: 'current', target: { kind: 'User', id: 'actor-alice' } }
      : { status: 'not-found' },
  slugsForActor: () => ({
    status: 'ok',
    username: 'owner',
    slug: 'demo',
    ownerId: 'person',
    id: 'repo',
  }),
}))
vi.mock('../../src/bootstrap/operations/repository/repository-public.server.ts', () => ({
  listIssuesForActor: (_: unknown, input: { expectedSubject?: string }) =>
    input.expectedSubject === 'other'
      ? { status: 'forbidden' }
      : { status: 'ok', canManage: true, issues: rows },
}))
vi.mock('../../src/bootstrap/operations/issue/issue-public.server.ts', () => ({
  issueOperation: () => () => ({ status: 'ok', issue: rows[0] }),
}))
const rows = [1, 2, 3].map((number) => ({
  title: 'Issue',
  number,
  repositoryId: 'repo',
  id: String(number),
  version: 1,
  closeReason: number === 2 ? 'completed' : null,
  assigneeId: number === 1 ? 'actor-alice' : null,
  createdBy: number === 2 ? 'actor-alice' : 'actor-bob',
  mentionedUserIds: number === 3 ? ['actor-alice'] : [],
  createdAt: number * 1000,
  comments:
    number === 1
      ? [
          { id: 'hidden', deleted: true, body: 'redacted', authorId: 'u' },
          { id: 'c', authorId: 'u', createdAt: 1000, body: 'visible' },
        ]
      : [],
}))
const base = 'https://example.org/api/repos/owner/demo/issues'
const params = { owner: 'owner', repo: 'demo' }
const list = (q: string) => listIssues({ request: new Request(base + q), params })
it('filters and sorts authorized issues before slicing, preserving triage metadata for empty pages', async () => {
  const response = await list('')
  expect(await response.json()).toMatchObject([
    { number: 3, state: 'open' },
    { number: 1, state: 'open' },
  ])
  expect(await (await list('?state=all&direction=asc&per_page=1&page=2')).json()).toMatchObject([
    { number: 2, state: 'closed', state_reason: 'completed' },
  ])
  const empty = await list('?state=closed&page=2')
  expect(await empty.json()).toEqual([])
  expect(empty.headers.get('x-can-manage-issues')).toBe('true')
  const denied = await list('?expectedSubject=other')
  expect(denied.status).toBe(403)
  expect(denied.headers.has('x-can-manage-issues')).toBe(false)
})
it.each([
  '?page=0',
  '?per_page=101',
  '?state=all&state=open',
  '?since=invalid',
  '?unknown=1',
  '?ownerId=bad',
])('rejects ambiguous or invalid issue queries %s', async (q) => {
  expect((await list(q)).status).toBe(400)
})
it('returns only the addressed issue and keeps hidden comments out of public links', async () => {
  const input = { params: { ...params, issue_number: '1' }, request: new Request(base + '/1') }
  expect(await (await readIssue(input)).json()).toMatchObject({
    number: 1,
    url: base + '/1',
    html_url: 'https://example.org/owner/demo/issues/1',
    comments: 1,
  })
  expect(
    await (
      await listIssueComments({ ...input, request: new Request(base + '/1/comments') })
    ).json(),
  ).toMatchObject([
    {
      id: 'c',
      url: 'https://example.org/api/repos/owner/demo/issues/comments/c',
      issue_url: base + '/1',
    },
  ])
  const patch = (body: object) =>
    updateIssue({
      ...input,
      request: new Request(base + '/1', { method: 'PATCH', body: JSON.stringify(body) }),
    })
  expect(await (await patch({ state: 'open', expectedVersion: 1 })).json()).toMatchObject({
    number: 1,
    state: 'open',
  })
  expect((await patch({ state: 'open', expectedVersion: 1, assigneeId: 'u' })).status).toBe(400)
})
it('returns the committed comment resource, not the parent issue', async () => {
  const { commentOnIssue } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts')
  const response = await commentOnIssue({
    params: { ...params, issue_number: '1' },
    request: new Request(base + '/1/comments', {
      method: 'POST',
      body: JSON.stringify({ body: 'visible', requestId: 'request' }),
    }),
  })
  expect(response.status).toBe(201)
  expect(await response.json()).toMatchObject({ id: 'c', body: 'visible', issue_url: base + '/1' })
})

it.each([
  ['assignee=alice', [1]],
  ['assignee=*', [1]],
  ['assignee=none', [3, 2]],
  ['creator=alice', [2]],
  ['mentioned=alice', [3]],
  ['creator=missing', []],
  ['creator=alice&assignee=alice', []],
] as const)('filters by public usernames only after access succeeds %s', async (q, numbers) => {
  const response = await list('?state=all&' + q)
  expect(response.status).toBe(200)
  expect((await response.json()).map((row: { number: number }) => row.number)).toEqual(numbers)
})

it('passes only valid milestone numbers and comma-separated labels into authorized reads', async () => {
  for (const q of ['milestone=2', 'milestone=*', 'milestone=none', 'labels=red,blue'])
    expect((await list('?' + q)).status).toBe(200)
  for (const q of ['milestone=0', 'milestone=2a', 'labels=red,,blue'])
    expect((await list('?' + q)).status).toBe(400)
})
it('combines active issue labels and milestones, excluding foreign targets and retired facts', async () => {
  const { classificationMatches } =
    await import('../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-classifications.server.ts')
  const matches = classificationMatches(
    { milestone: '2', labels: ['red', 'BLUE'] },
    [{ id: 'm', number: 2, state: 'open' }],
    [
      { id: '1', milestoneId: 'm' },
      { id: '2', milestoneId: 'm' },
    ],
    [
      { id: 'r', name: 'Red', deleted: false },
      { id: 'b', name: 'blue', deleted: false },
    ],
    [
      { kind: 'issue', targetId: '1', labelId: 'r' },
      { kind: 'issue', targetId: '1', labelId: 'b' },
      { kind: 'issue', targetId: '2', labelId: 'r' },
      { kind: 'discussion', targetId: '2', labelId: 'b' },
    ],
  )
  expect(['1', '2', '3'].filter(matches)).toEqual(['1'])
  expect(
    classificationMatches(
      { milestone: 'none' },
      [{ id: 'm', number: 2, state: 'deleted' }],
      [{ id: '1', milestoneId: 'm' }],
      [],
      [],
    )('1'),
  ).toBe(true)
})

it('resolves one current assignee login, and rejects ambiguous or unknown assignments', async () => {
  const patch = (body: object) =>
    updateIssue({
      params: { ...params, issue_number: '1' },
      request: new Request(base + '/1', {
        method: 'PATCH',
        body: JSON.stringify({ ...body, expectedVersion: 1 }),
      }),
    })
  expect((await patch({ assignee: 'alice' })).status).toBe(200)
  expect((await patch({ assignees: ['alice'] })).status).toBe(200)
  expect((await patch({ assignees: [] })).status).toBe(200)
  expect((await patch({ assignee: null })).status).toBe(200)
  expect((await patch({ assignee: 'missing' })).status).toBe(404)
  expect((await patch({ assignee: 'alice', assigneeId: 'forged' })).status).toBe(400)
  expect((await patch({ assignees: ['alice', 'bob'] })).status).toBe(400)
})
it('binds comment author links to current public names and hides unbound identities', async () => {
  const get = async () =>
    (
      await listIssueComments({
        params: { ...params, issue_number: '1' },
        request: new Request(base + '/1/comments'),
      })
    ).json()
  expect(await get()).toMatchObject([
    {
      user: {
        id: 'u',
        login: 'alice',
        url: 'https://example.org/api/users/alice',
        repos_url: 'https://example.org/api/users/alice/repos',
      },
    },
  ])
  const { publicUsernamesForActor } =
    await import('../../src/bootstrap/operations/account/account-public.server.ts')
  vi.mocked(publicUsernamesForActor).mockResolvedValueOnce(new Map())
  expect(await get()).toMatchObject([{ user: null }])
})
it('resolves one create-time assignee, refusing ambiguous and unknown names before creation', async () => {
  const { createIssue } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts')
  const create = (body: object) =>
    createIssue({
      params,
      request: new Request(base, {
        method: 'POST',
        body: JSON.stringify({ title: 'A', requestId: 'r', ...body }),
      }),
    })
  expect((await create({ assignee: 'alice' })).status).toBe(201)
  expect((await create({ assignees: ['alice'] })).status).toBe(201)
  expect((await create({ assignee: 'other' })).status).toBe(404)
  expect((await create({ assignee: 'alice', assignees: [] })).status).toBe(400)
  expect((await create({ assignees: ['alice', 'other'] })).status).toBe(400)
})
it('projects author and assignee independently and uses only the actual close occurrence', async () => {
  const { issueResource } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/issue/issue-resource.http.server.ts')
  const row = { ...rows[0], closeReason: 'completed' as const, closedAt: 2000, updatedAt: 5000 }
  const names = new Map([
    ['actor-bob', 'bob'],
    ['actor-alice', 'alice'],
  ])
  const projected = issueResource(new Request(base), params, row, names)
  expect(projected).toMatchObject({
    user: { login: 'bob' },
    assignee: { login: 'alice' },
    closed_at: '1970-01-01T00:00:02.000Z',
    comments: 1,
    labels_url: base + '/1/labels{/name}',
    events_url: base + '/1/events',
  })
  expect(
    issueResource(new Request(base), params, { ...row, closeReason: null }, new Map()),
  ).toMatchObject({ user: null, assignee: null, closed_at: null })
})

it('returns current issue labels, milestone, lock and moderated count on lists and mutations', async () => {
  const { issueResource } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/issue/issue-resource.http.server.ts')
  const label = { id: 'l', name: 'Needs review', color: '123456', description: 'Review' }
  const milestone = {
    id: 'm',
    createdAt: 1000,
    updatedAt: 2000,
    closedAt: null,
    createdBy: 'unbound',
    openIssues: 2,
    closedIssues: 1,
    number: 4,
    title: 'Phase',
    description: 'Close',
    state: 'open' as const,
    dueOn: null,
  }
  const row = {
    ...rows[0],
    closeReason: null,
    classification: { labels: [label], milestone },
    repositoryArchived: true,
  }
  const result = issueResource(new Request(base), params, row, new Map())
  expect(result).toMatchObject({
    comments: 1,
    locked: true,
    labels: [
      { ...label, url: 'https://example.org/api/repos/owner/demo/labels?name=Needs%20review' },
    ],
    milestone: {
      id: 'm',
      number: 4,
      title: 'Phase',
      state: 'open',
      due_on: null,
      creator: null,
      open_issues: 2,
      closed_issues: 1,
      created_at: '1970-01-01T00:00:01.000Z',
      updated_at: '1970-01-01T00:00:02.000Z',
      closed_at: null,
    },
  })
  expect(result).not.toHaveProperty('classification')
  expect(result).not.toHaveProperty('repositoryArchived')
  expect(await (await list('?state=all')).json()).toContainEqual(
    expect.objectContaining({ id: '1', labels: [], milestone: null, locked: false, comments: 1 }),
  )
})

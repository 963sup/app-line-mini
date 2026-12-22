import { beforeEach, expect, it, vi } from 'vitest'
import {
  DELETE,
  PATCH,
} from '../../src/contexts/collaboration/adapters/inbound/http/repository/repository/manage-repository.http.server.ts'

const manage = vi.hoisted(() => vi.fn(() => Promise.resolve({ status: 'ok' })))
vi.mock('../../src/bootstrap/bootstrap-public.server.ts', () => ({
  withPrincipal: (
    _request: Request,
    input: unknown,
    invoke: (actor: object, input: unknown) => unknown,
  ) => invoke({ subject: 'me' }, input),
}))
vi.mock('../../src/bootstrap/operations/account/account-public.server.ts', () => ({
  slugsForActor: () => ({
    status: 'ok',
    username: 'alice',
    slug: 'demo',
    id: 'resolved',
    ownerId: 'me',
  }),
}))
vi.mock('../../src/bootstrap/operations/repository/repository-public.server.ts', () => ({
  manageRepositoryForActor: manage,
  readAddressForActor: (_actor: unknown, { repo }: { repo: string }) => ({
    status: 'ok',
    id: 'resolved',
    owner: { id: 'me', login: 'alice' },
    name: repo,
    description: null,
    homepage: null,
    private: true,
    visibility: 'private',
    has_issues: true,
    has_wiki: true,
    has_projects: true,
    has_discussions: true,
    has_pages: false,
    mirror_url: null,
    size: 0,
    has_pull_requests: true,
    allow_merge_commit: true,
    allow_update_branch: true,
    allow_forking: true,
    created_at: new Date(0).toISOString(),
    updated_at: new Date(1).toISOString(),
    default_branch: 'main',
    fork: false,
    pushed_at: null,
    open_issues: 0,
    open_issues_count: 0,
    forks: 0,
    forks_count: 0,
    watchers: 0,
    watchers_count: 0,
    stargazers_count: 0,
    subscribers_count: 0,
    archived: false,
  }),
}))
beforeEach(() => manage.mockClear())
function call(method: 'PATCH' | 'DELETE', body?: object) {
  return (method === 'PATCH' ? PATCH : DELETE)({
    request: new Request('https://example.org/api/repos/alice/demo', {
      method,
      body: JSON.stringify(body),
    }),
    params: { owner: 'alice', repo: 'demo' },
  })
}
it.each([
  { action: 'delete' },
  { name: 'new', id: 'other' },
  { archived: 'yes' },
  { name: 'a', archived: true },
  { organizationId: 'forge' },
  {},
])('refuses ambiguous or injected PATCH fields %j', async (body) => {
  expect((await call('PATCH', body)).status).toBe(400)
  expect(manage).not.toHaveBeenCalled()
})
it('binds rename to resolved identity and preserves optimistic version', async () => {
  expect((await call('PATCH', { name: 'new', expectedVersion: 3 })).status).toBe(200)
  expect(manage).toHaveBeenCalledWith(
    { subject: 'me' },
    { action: 'rename', target: { id: 'resolved', expectedVersion: 3 }, name: 'new' },
  )
})
it('deletes exactly the resolved resource without requiring JSON', async () => {
  const response = await call('DELETE')
  expect(response.status).toBe(204)
  expect(response.body).toBeNull()
  expect(manage).toHaveBeenCalledWith(
    { subject: 'me' },
    { action: 'delete', target: { id: 'resolved' } },
  )
})
it('does not translate a conflict to success', async () => {
  manage.mockResolvedValueOnce({ status: 'conflict' })
  expect((await call('DELETE', { expectedVersion: 3 })).status).toBe(409)
})
it('gives parse and authorization failures a public message without leaking input', async () => {
  const bad = await call('PATCH', { name: 'secret', action: 'delete' })
  expect(await bad.json()).toMatchObject({ message: 'Invalid request' })
  manage.mockResolvedValueOnce({ status: 'forbidden' })
  const denied = await call('PATCH', { name: 'secret' })
  expect(denied.status).toBe(403)
  expect(await denied.json()).toMatchObject({ message: 'Forbidden', status: 'forbidden' })
})
it('requires a version to combine archival with metadata and sends one mutation', async () => {
  expect((await call('PATCH', { description: 'notes', archived: true })).status).toBe(400)
  expect(manage).not.toHaveBeenCalled()
  expect(
    (await call('PATCH', { name: 'new', description: 'notes', archived: true, expectedVersion: 4 }))
      .status,
  ).toBe(200)
  expect(manage).toHaveBeenCalledTimes(1)
  expect(manage).toHaveBeenCalledWith(
    { subject: 'me' },
    {
      action: 'rename',
      name: 'new',
      description: 'notes',
      archived: true,
      target: { id: 'resolved', expectedVersion: 4 },
    },
  )
})

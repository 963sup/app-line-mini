import { expect, it, vi } from 'vitest'
import { readOperationContracts } from '../../scripts/operation/operation-contracts.tool.ts'
import { manageIssueItemsForActor } from '../../src/contexts/collaboration/application/project-manage-issue-items.command.ts'

it('binds named project lists and item changes to GitHub owner and number paths', () => {
  const endpoints = readOperationContracts().map((op) => op.endpoint)
  for (const target of ['orgs/$org', 'users/$username']) {
    const path = '/api/' + target + '/projectsV2'
    expect(endpoints).toContain('GET ' + path)
    expect(endpoints).toContain('POST ' + path + '/$project_number/items')
    expect(endpoints).toContain('DELETE ' + path + '/$project_number/items/$item_id')
  }
  expect(endpoints).not.toContain('POST /api/projects/items')
})
it('cannot mutate an item through a stale owner binding even when the caller manages both owners', async () => {
  const items = vi.fn()
  const command = {
    action: 'remove' as const,
    projectId: 'project',
    itemId: 'item',
    address: { ownerId: 'old', number: 3 },
  }
  const result = await manageIssueItemsForActor('caller', command, {
    read: () => Promise.resolve({ ownerId: 'new' }),
    access: () => Promise.resolve({ ownerId: 'new', canManage: true, ownerVersion: 1 }),
    items,
  })
  expect(result.status).toBe('not-found')
  expect(items).not.toHaveBeenCalled()
})

const { write } = vi.hoisted(() => ({ write: vi.fn() }))
vi.mock('../../src/bootstrap/bootstrap-public.server.ts', () => ({
  withPrincipal: (
    _request: Request,
    _input: unknown,
    perform: (actor: { subject: string }) => unknown,
  ) => Promise.resolve(perform({ subject: 'self' })),
}))
vi.mock('../../src/bootstrap/operations/account/account-public.server.ts', () => ({
  resolveUsernameForActor: (_actor: unknown, { username }: { username: string }) =>
    Promise.resolve({
      status: 'current',
      target: { kind: username === 'org' ? 'Organization' : 'User', id: username },
    }),
  slugsForActor: vi.fn(),
}))
vi.mock('../../src/bootstrap/operations/repository/repository-public.server.ts', () => ({
  listIssuesForActor: vi.fn(),
}))
vi.mock('../../src/bootstrap/operations/project/project-public.server.ts', () => ({
  listMyProjectsForActor: (_actor: unknown, { expectedSubject }: { expectedSubject?: string }) =>
    Promise.resolve(
      expectedSubject && expectedSubject !== 'self'
        ? { status: 'forbidden' }
        : {
            status: 'ok',
            projects: [
              { id: 'one', number: 1, title: 'One' },
              { id: 'two', number: 2, title: 'Two', lifecycle: { closed: true } },
            ],
          },
    ),
  manageIssueItemsForActor: write,
}))
it('never defaults another username to the caller and binds item paths by owner, project number and item ID', async () => {
  const { listUserProjects, listOrganizationProjects, addUserItem, deleteOrganizationItem } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts')
  const url = 'https://example.org/'
  const request = new Request(url + '?q=is:closed&after=1&per_page=1')
  expect((await listUserProjects({ request, params: { username: 'other' } })).status).toBe(404)
  expect((await listOrganizationProjects({ request, params: { org: 'self' } })).status).toBe(404)
  expect(
    (
      await listUserProjects({
        request: new Request(url + '?expectedSubject=other'),
        params: { username: 'self' },
      })
    ).status,
  ).toBe(403)
  expect(
    await (await listOrganizationProjects({ request, params: { org: 'org' } })).json(),
  ).toEqual([{ id: 'two', number: 2, title: 'Two', closed: true, public: false }])
  const add = (extra: object) =>
    addUserItem({
      params: { username: 'self', project_number: '1' },
      request: new Request(url, {
        method: 'POST',
        body: JSON.stringify({ type: 'Issue', id: 'issue', ...extra }),
      }),
    })
  expect((await add({ project_number: '2' })).status).toBe(400)
  expect((await add({ owner: 'other', repo: 'demo', number: 3 })).status).toBe(400)
  expect(write).not.toHaveBeenCalled()
  write
    .mockResolvedValueOnce({ status: 'ok', itemId: 'inclusion' })
    .mockResolvedValueOnce({ status: 'ok' })
  const added = await add({})
  expect(added.status).toBe(201)
  expect(await added.json()).toMatchObject({ id: 'inclusion' })
  expect(write).toHaveBeenCalledWith(
    { subject: 'self' },
    { action: 'add', projectId: 'one', address: { ownerId: 'self', number: 1 }, issueId: 'issue' },
  )
  const removed = await deleteOrganizationItem({
    request: new Request(url, { method: 'DELETE' }),
    params: { org: 'org', project_number: '2', item_id: 'inclusion' },
  })
  expect(removed.status).toBe(204)
  expect(await removed.text()).toBe('')
  expect(write).toHaveBeenLastCalledWith(
    { subject: 'self' },
    {
      action: 'remove',
      projectId: 'two',
      address: { ownerId: 'org', number: 2 },
      itemId: 'inclusion',
    },
  )
})

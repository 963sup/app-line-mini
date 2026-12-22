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

const { write, edit } = vi.hoisted(() => ({
  write: vi.fn(),
  edit: vi.fn().mockResolvedValue({ status: 'ok' }),
}))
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
  publicUsernamesForActor: () => Promise.resolve(new Map([['creator', 'bob']])),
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
              {
                id: 'one',
                number: 1,
                title: 'One',
                createdAt: 1000,
                updatedAt: 2000,
                items: [
                  {
                    kind: 'issue',
                    id: 'inclusion',
                    title: 'Work',
                    createdAt: 1000,
                    updatedAt: 2000,
                    fieldValues: [{ fieldId: 'status', value: 'todo', version: 2 }],
                  },
                ],
              },
              {
                id: 'two',
                number: 2,
                title: 'Two',
                createdBy: 'creator',
                createdAt: 1000,
                updatedAt: 3000,
                lifecycle: { closed: true, closedAt: 2000 },
              },
            ],
          },
    ),
  manageIssueItemsForActor: write,
  manageFieldsForActor: edit,
}))
it('never defaults another username to the caller and binds item paths by owner, project number and item ID', async () => {
  const { listUserProjects, listOrganizationProjects, addUserItem, deleteOrganizationItem } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts')
  const url = 'https://example.org/'
  const request = new Request(url + '?q=is:closed&after=1&per_page=1')
  for (const response of [
    await listUserProjects({ request: new Request(url), params: { username: 'self' } }),
    await listOrganizationProjects({ request: new Request(url), params: { org: 'org' } }),
  ])
    expect(response.status).toBe(409)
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
  ).toMatchObject([
    {
      creator: { id: 'creator', login: 'bob' },
      created_at: '1970-01-01T00:00:01.000Z',
      closed_at: '1970-01-01T00:00:02.000Z',
      updated_at: '1970-01-01T00:00:03.000Z',
      deleted_by: null,
      deleted_at: null,
      id: 'two',
      number: 2,
      title: 'Two',
      closed: true,
      public: false,
      node_id: 'Project:two',
      owner: { id: 'org', login: 'org', type: 'Organization' },
    },
  ])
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

it('reads visible inclusions, pins the owner and rejects duplicate edits before dispatch', async () => {
  const { listUserItems, readOrganizationItem, updateUserItem } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts')
  const params = { username: 'self', project_number: '1', item_id: 'inclusion' }
  const url = 'https://example.org/'
  const rows = await listUserItems({
    request: new Request(url + '?fields[]=status&per_page=1'),
    params,
  })
  expect(rows.status).toBe(200)
  expect(await rows.json()).toMatchObject([
    {
      id: 'inclusion',
      content_type: 'Issue',
      created_at: '1970-01-01T00:00:01.000Z',
      archived_at: null,
    },
  ])
  expect(
    (
      await readOrganizationItem({
        request: new Request(url),
        params: { org: 'org', project_number: '1', item_id: 'hidden' },
      })
    ).status,
  ).toBe(404)
  const field = { id: 'status', value: 'done' }
  const update = (fields: Array<unknown>) =>
    updateUserItem({
      params,
      request: new Request(url, { method: 'PATCH', body: JSON.stringify({ fields }) }),
    })
  expect((await update([field, field])).status).toBe(400)
  expect((await update([field])).status).toBe(200)
  expect(edit).toHaveBeenCalledWith(
    { subject: 'self' },
    expect.objectContaining({
      projectId: 'one',
      ownerId: 'self',
      projectNumber: 1,
      itemId: 'inclusion',
      changes: [{ fieldId: 'status', value: 'done', expectedVersion: 2 }],
    }),
  )
})
it('plans all fields together and rejects stale siblings, preserving the original snapshot', async () => {
  const { planFieldBatch } =
    await import('../../src/contexts/collaboration/domain/project-planning-project-item.entity.ts')
  const item = { kind: 'draft' as const, title: 'a' }
  const fields = ['a', 'b'].map((id) => ({
    field: { id, name: id, kind: 'text' as const, version: 1, options: [] },
    fieldId: id,
    value: 'new',
    expectedVersion: 0,
  }))
  const plan = planFieldBatch(item, fields)
  expect(plan?.fieldValues).toHaveLength(2)
  expect(planFieldBatch(item, [fields[0], { ...fields[1], expectedVersion: 5 }])).toBeUndefined()
  expect(planFieldBatch(item, [fields[0], fields[0]])).toBeUndefined()
  expect(item).toEqual({ kind: 'draft', title: 'a' })
})

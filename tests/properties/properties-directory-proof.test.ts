import { expect, it, vi } from 'vitest'
import { readAccount } from '../../src/contexts/governance/application/organization-read-account.query.ts'
import { searchResourceDirectory } from '../../src/contexts/governance/application/organization-search-directory.query.ts'
import { listDirectoryPage } from '../../src/contexts/governance/application/iam-list-directory-page.query.ts'
import { changeUserProfile } from '../../src/contexts/engagement/application/social-change-user-profile.command.ts'

it('the private reader checks the requested and returned accounts and projects no extra fields', async () => {
  const viewer = { subject: 'viewer' }
  const own = { id: viewer.subject, createdAt: 'date' }
  const find = vi.fn((id: string) => Promise.resolve({ ...own, id, secret: 'hidden' }))
  expect(await readAccount(viewer, { accountId: 'other' }, { find })).toEqual({
    status: 'forbidden',
  })
  expect(await readAccount(viewer, {}, { find, canRead: () => false })).toEqual({
    status: 'forbidden',
  })
  expect(find).not.toHaveBeenCalled()
  find.mockResolvedValueOnce({ ...own, id: 'other', secret: 'private' })
  expect(await readAccount(viewer, {}, { find })).toEqual({ status: 'forbidden' })
  expect(await readAccount(viewer, {}, { find })).toEqual({ status: 'ok', account: own })
  expect(await readAccount(viewer, {}, { find: () => Promise.resolve(null) })).toEqual({
    status: 'unauthenticated',
  })
})

it('a directory continuation is scoped to its actor and view and never revives removed sources', async () => {
  const subject = 'viewer'
  const input = { subject, kind: 'repository' as const }
  const org = 'organization:alpha'
  const visited: Array<string> = []
  const sources: Parameters<typeof listDirectoryPage>[1] = {
    memberships: () => Promise.resolve([{ id: org }]),
    directlyGrantedRepositories: () => Promise.resolve([]),
    async *scan({ owner }) {
      visited.push(owner)
      yield await Promise.resolve({
        rows: [],
        cursor: { after: 'seen' },
        more: owner === org,
        contentReads: 0,
      })
    },
    onUnavailable: vi.fn(),
  }
  const first = await listDirectoryPage(input, sources)
  if (first.status !== 'ok' || !first.nextCursor) throw Error('Expected a continuing page')
  const next = { ...input, cursor: first.nextCursor }
  expect(await listDirectoryPage({ ...next, subject: 'other' }, sources)).toEqual({
    status: 'invalid',
  })
  expect(await listDirectoryPage({ ...next, kind: 'project' }, sources)).toEqual({
    status: 'invalid',
  })
  expect(visited).toEqual([org])
  const withoutMembership = { ...sources, memberships: () => Promise.resolve([]) }
  expect(await listDirectoryPage(next, withoutMembership)).toEqual({
    status: 'ok',
    coverage: 'complete',
    items: [],
    nextCursor: null,
  })
  expect(visited).toEqual([org, subject])
  const failed = await listDirectoryPage(next, {
    ...withoutMembership,
    memberships: () => Promise.reject(new Error('offline')),
  })
  expect(failed).toMatchObject({ coverage: 'unavailable', nextCursor: first.nextCursor })
  expect(sources.onUnavailable).toHaveBeenCalledOnce()
})

it('search separates profile pickers selected owners and the current grant set', async () => {
  const query = { subject: 'viewer', term: 'Ada' }
  const direct = { ownerId: 'external', name: 'Ada', id: 'repo' }
  const sources = {
    profiles: vi.fn(() => Promise.resolve([{ id: 'p', displayName: 'Ada' }])),
    memberships: vi.fn(() =>
      Promise.resolve([
        { id: 'organization:a', name: 'Ada' },
        { id: 'enterprise:b', name: 'Ada' },
      ]),
    ),
    directlyGrantedRepositories: vi.fn(() => Promise.resolve([direct])),
    repositories: vi.fn(() => Promise.resolve([])),
    projects: vi.fn(() => Promise.resolve([])),
  }
  const hit = { kind: 'account', id: 'p', title: 'Ada' }
  expect(await searchResourceDirectory({ ...query, profilesOnly: true }, sources)).toEqual({
    status: 'ok',
    hits: [hit],
  })
  expect(sources.profiles).toHaveBeenCalledWith(query.subject, query.term, true)
  expect(sources.repositories).not.toHaveBeenCalled()
  expect(sources.projects).not.toHaveBeenCalled()
  expect(await searchResourceDirectory({ ...query, ownerId: 'chosen' }, sources)).toEqual({
    status: 'ok',
    hits: [],
  })
  expect(sources.memberships).not.toHaveBeenCalled()
  expect(sources.directlyGrantedRepositories).not.toHaveBeenCalled()
  expect(sources.repositories).toHaveBeenCalledWith('chosen', query.subject)
  expect(sources.projects).toHaveBeenCalledWith('chosen', query.subject)
  sources.repositories.mockClear()
  sources.projects.mockClear()
  expect(await searchResourceDirectory(query, sources)).toEqual({
    status: 'ok',
    hits: [
      { kind: 'repository', id: direct.id, ownerId: direct.ownerId, title: direct.name },
      hit,
      { kind: 'organization', id: 'organization:a', title: 'Ada' },
    ],
  })
  const expectedCalls = [
    ['viewer', query.subject],
    ['organization:a', query.subject],
  ]
  expect(sources.repositories.mock.calls).toEqual(expectedCalls)
  expect(sources.projects.mock.calls).toEqual(expectedCalls)
  sources.directlyGrantedRepositories.mockResolvedValue([])
  expect(await searchResourceDirectory(query, sources)).toEqual({
    status: 'ok',
    hits: [hit, { kind: 'organization', id: 'organization:a', title: 'Ada' }],
  })
})

it('directory keeps the first 50 matches of each resource type without duplicating scoped grants', async () => {
  const subject = 'viewer'
  const ids = Array.from({ length: 55 }, (_, i) => 'r' + String(i).padStart(2, '0'))
  const rows = [...ids].reverse().map((id) => ({ id, name: 'Ada' }))
  const result = await searchResourceDirectory(
    { subject, term: 'ADA' },
    {
      memberships: () => Promise.resolve([]),
      profiles: () => Promise.resolve([]),
      directlyGrantedRepositories: () =>
        Promise.resolve([
          { ownerId: subject, id: 'duplicate', name: 'Ada' },
          { ownerId: 'external', id: 'external', name: 'Ada' },
        ]),
      repositories: () => Promise.resolve(rows),
      projects: () =>
        Promise.resolve(
          rows.map(({ id, name }, i) => ({
            id,
            ownerId: subject,
            title: name,
            number: i + 1,
          })),
        ),
    },
  )
  expect(result.hits.filter((hit) => hit.kind === 'repository').map((hit) => hit.id)).toEqual([
    'external',
    ...ids.slice(0, 49),
  ])
  expect(result.hits.filter((hit) => hit.kind === 'project').map((hit) => hit.id)).toEqual(
    ids.slice(0, 50),
  )
})

it('rename forwards only the current profile and reports a missing record without fallback', async () => {
  const rename = vi.fn(() => Promise.resolve(true))
  const ports = { rename, remove: vi.fn(), status: vi.fn() }
  const command = {
    action: 'rename' as const,
    name: 'Ada',
    bio: 'Author',
    details: { location: 'Taipei' },
  }
  expect(await changeUserProfile('u', command, ports)).toEqual({
    status: 'ok',
    user: { id: 'u', name: 'Ada' },
  })
  expect(rename).toHaveBeenCalledWith('u', 'Ada', 'Author', { location: 'Taipei' })
  rename.mockResolvedValue(false)
  expect(await changeUserProfile('v', command, ports)).toEqual({ status: 'not-found' })
  expect(rename).toHaveBeenLastCalledWith('v', 'Ada', 'Author', { location: 'Taipei' })
  expect(ports.remove).not.toHaveBeenCalled()
  expect(ports.status).not.toHaveBeenCalled()
})

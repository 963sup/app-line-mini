import { expect, it, vi } from 'vitest'
import { readAccount } from '../../src/contexts/governance/organization/application/queries/directory/read-account.ts'
import { searchResourceDirectory } from '../../src/contexts/governance/organization/application/queries/directory/search-directory.ts'
import { listDirectoryPage } from '../../src/contexts/governance/iam/application/queries/directory/list-directory-page.ts'
import { changeUserProfile } from '../../src/contexts/engagement/social/application/commands/profile/change-user-profile.ts'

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
  expect(sources.repositories).toHaveBeenCalledWith(new Set(['chosen']), [])
  expect(sources.projects).toHaveBeenCalledWith(new Set(['chosen']))
  expect(await searchResourceDirectory(query, sources)).toEqual({
    status: 'ok',
    hits: [hit, { kind: 'organization', id: 'organization:a', title: 'Ada' }],
  })
  expect(sources.repositories).toHaveBeenLastCalledWith(new Set(['viewer', 'organization:a']), [
    direct,
  ])
  sources.directlyGrantedRepositories.mockResolvedValue([])
  await searchResourceDirectory(query, sources)
  expect(sources.repositories).toHaveBeenLastCalledWith(new Set(['viewer', 'organization:a']), [])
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

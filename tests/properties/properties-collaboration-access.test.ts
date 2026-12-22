import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { readDiscussionView } from '../../src/contexts/collaboration/application/repository-read-discussions.query.ts'
import { listMyProjectsForActor } from '../../src/contexts/collaboration/application/project-list-my-projects.query.ts'
import { listMyProjectsContract } from '../../src/contexts/collaboration/contracts/project-list-my-projects.contract.ts'
import { listRepositoriesContract } from '../../src/contexts/collaboration/contracts/repository-list-repositories.contract.ts'
import { readDiscussionsContract } from '../../src/contexts/collaboration/contracts/repository-discussion-read-discussions.contract.ts'
import { repositoryActions } from '../../src/contexts/collaboration/domain/repository-access.policy.ts'
import { repositoryDisclosure } from '../../src/contexts/collaboration/domain/repository-directory.service.ts'

it('discussion management requires a live repository and a manager', async () => {
  const reader = {
    categories: () => Promise.resolve([]),
    list: () => Promise.resolve([]),
    detail: () => Promise.resolve(undefined),
  }
  for (const archived of [false, true])
    for (const canManage of [false, true]) {
      const result = await readDiscussionView(reader, undefined, {
        archived,
        canManage,
        canMaintain: false,
      })
      expect(parse(readDiscussionsContract.outputFor({}), result)).toMatchObject({
        capabilities: { archived, canManage: !archived && canManage },
      })
    }
})

it('directory settings survive archival only for admins and owners, never granting writes', () => {
  for (const role of ['read', 'triage', 'write', 'maintain', 'admin', 'owner']) {
    for (const archived of [false, true]) {
      const owner = role === 'owner'
      const access = { owner, ...repositoryActions({ archived }, 'viewer', owner ? 'admin' : role) }
      const capabilities = repositoryDisclosure(access, 'directory', true)?.capabilities
      const row = { id: 'repo', name: 'repo', capabilities }
      expect(
        parse(listRepositoriesContract.rpcOutput, {
          status: 'ok',
          canCreate: owner,
          repositories: [row],
        }),
      ).toMatchObject({
        repositories: [
          {
            capabilities: {
              ownerSettings: owner,
              canWrite: !archived && ['write', 'maintain', 'admin', 'owner'].includes(role),
              canManageAccess: owner || role === 'admin',
              canMaintainSettings: owner || role === 'admin' || (role === 'maintain' && !archived),
            },
          },
        ],
      })
      for (const view of ['activity', 'summary'] as const)
        expect(repositoryDisclosure(access, view, true)?.capabilities).toBeUndefined()
    }
  }
  const summary = repositoryActions({ directReaders: ['viewer'] }, 'viewer', undefined)
  expect(
    repositoryDisclosure({ ...summary, owner: false }, 'directory', true)?.capabilities,
  ).toBeUndefined()
})

it('project capabilities follow owner access and pin the roster version before listing', async () => {
  const organizationId = 'organization:team'
  const list = vi.fn(() => Promise.resolve([]))
  for (const canManage of [false, true]) {
    const read = () => Promise.resolve({ ownerId: organizationId, ownerVersion: 7, canManage })
    const result = await listMyProjectsForActor('viewer', { organizationId }, read, list)
    expect(list).toHaveBeenLastCalledWith(organizationId, 'viewer', 7, {})
    expect(parse(listMyProjectsContract.output, result)).toMatchObject({
      canCreate: canManage,
      canManage,
      canLinkRepository: canManage,
    })
  }
  list.mockClear()
  for (const scope of [
    undefined,
    { ownerId: organizationId, ownerVersion: null, canManage: true },
    { ownerId: 'other', ownerVersion: 7, canManage: true },
  ]) {
    expect(
      await listMyProjectsForActor(
        'viewer',
        { organizationId },
        () => Promise.resolve(scope),
        list,
      ),
    ).toEqual({ status: 'forbidden' })
  }
  expect(list).not.toHaveBeenCalled()
})

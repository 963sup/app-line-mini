import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import { listGlobalResources } from './directory-page.server.ts'
import type { ResourcePageInput } from '../../../../contexts/account/contracts/application.ts'
import { readAccountMemberships } from '../collaboration.server.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryContentPage,
  readRepositorySummaryPage,
} from '../../repository/collaboration.server.ts'

export async function listGlobalResourcesForActor(actor: Principal, input: ResourcePageInput) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  const readStartedAt = Date.now()
  const owners = new Set<string>()
  const repositories = new Set<string>()
  const result = await listGlobalResources(input, {
    memberships: readAccountMemberships,
    projects: async (...args) => {
      const rows = await readProjectList(...args)
      owners.add(args[0])
      return rows
    },
    repositories: async (...args) => {
      const rows = await readRepositorySummaryPage(...args)
      owners.add(args[0])
      return rows
    },
    directlyGrantedRepositories: readDirectRepositoryList,
    content: async (...args) => {
      const rows = await readRepositoryContentPage(...args)
      repositories.add(args[0].repositoryId)
      return rows
    },
    onUnavailable: (error) => console.error('Directory source read failed', error),
  })
  if (result.status !== 'ok') return result
  for (const item of result.items) if (item.kind === 'repository') repositories.add(item.id)
  return { ...result, readStartedAt, owners: [...owners], repositories: [...repositories] }
}

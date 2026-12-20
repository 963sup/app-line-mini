import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import { listGlobalResources } from './directory-page.server.ts'
import type { ResourcePageInput } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import { readAccountMemberships } from '../collaboration.server.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryContentPage,
  readRepositorySummaryPage,
} from '../../repository/collaboration.server.ts'

export async function listGlobalResourcesForActor(actor: Principal, input: ResourcePageInput) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return listGlobalResources(input, {
    memberships: readAccountMemberships,
    projects: readProjectList,
    repositories: readRepositorySummaryPage,
    directlyGrantedRepositories: readDirectRepositoryList,
    content: readRepositoryContentPage,
    onUnavailable: (error) => console.error('Directory source read failed', error),
  })
}

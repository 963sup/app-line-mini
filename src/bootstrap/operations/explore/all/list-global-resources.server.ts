import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import {
  listGlobalResources,
  type ResourcePageInput,
} from '../../../../contexts/explore/contracts/application.ts'
import { readAccountMemberships } from '../../account/collaboration.server.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositorySummaryPage,
  readRepositoryContentPage,
} from '../../repository/collaboration.server.ts'

export function listGlobalResourcesForActor(actor: Principal, input: ResourcePageInput) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return listGlobalResources(input, {
    memberships: readAccountMemberships,
    projects: readProjectList,
    repositories: readRepositorySummaryPage,
    directlyGrantedRepositories: readDirectRepositoryList,
    content: readRepositoryContentPage,
    onUnavailable: (error) => console.error('Explore source read failed', error),
  })
}

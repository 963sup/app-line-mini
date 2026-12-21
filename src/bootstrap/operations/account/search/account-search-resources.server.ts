import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import {
  readAccountMemberships,
  searchPublicProfileSummaries,
} from '../account-collaboration.server.ts'
import { readProjectList } from '../../project/project-collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryList,
} from '../../repository/repository-collaboration.server.ts'
import { searchResourceDirectory } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { SearchScope } from '../../../../contexts/governance/contracts/organization-application.api.ts'

export async function searchResourcesForActor(actor: Principal, query: SearchScope) {
  if (!matchesRequiredSubject(actor.subject, query.subject)) return { status: 'forbidden' } as const
  return searchResourceDirectory(query, {
    memberships: readAccountMemberships,
    profiles: searchPublicProfileSummaries,
    directlyGrantedRepositories: readDirectRepositoryList,
    repositories: readRepositoryList,
    projects: readProjectList,
  })
}

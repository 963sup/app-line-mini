import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { readAccountMemberships, searchPublicProfileSummaries } from '../collaboration.server.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryList,
} from '../../repository/collaboration.server.ts'
import { searchResourceDirectory } from '../../../../contexts/governance/organization/contracts/application.ts'
import type { SearchScope } from '../../../../contexts/governance/organization/contracts/application.ts'
import { searchRepositories } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { searchProjects } from '../../../../contexts/collaboration/project/contracts/application.ts'

export async function searchResourcesForActor(actor: Principal, query: SearchScope) {
  if (!matchesRequiredSubject(actor.subject, query.subject)) return { status: 'forbidden' } as const
  return searchResourceDirectory(query, {
    memberships: readAccountMemberships,
    profiles: searchPublicProfileSummaries,
    directlyGrantedRepositories: readDirectRepositoryList,
    repositories: (owners, direct) =>
      searchRepositories(query.subject, query.term, owners, readRepositoryList, direct),
    projects: (owners) => searchProjects(query.subject, query.term, owners, readProjectList),
  })
}

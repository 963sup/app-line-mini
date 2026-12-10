import { readAccountMemberships, findPublicProfiles } from '../../account/collaboration.server.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryList,
} from '../../repository/collaboration.server.ts'
import { searchResources } from '../../../../contexts/explore/contracts/application.ts'
import type { SearchScope } from '../../../../contexts/explore/contracts/application.ts'

export async function searchResourcesForActor(actor: { subject: string }, query: SearchScope) {
  if (actor.subject !== query.subject) return { status: 'forbidden' } as const
  return searchResources(query, {
    memberships: readAccountMemberships,
    profiles: findPublicProfiles,
    projects: readProjectList,
    repositories: readRepositoryList,
    directlyGrantedRepositories: readDirectRepositoryList,
  })
}

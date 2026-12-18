import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { readAccountMemberships, searchPublicProfileSummaries } from '../collaboration.server.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryList,
} from '../../repository/collaboration.server.ts'
import { searchResourceDirectory } from '../../../../contexts/iam/contracts/application.ts'
import type { SearchScope } from '../../../../contexts/iam/contracts/application.ts'
import { searchRepositories } from '../../../../contexts/repository/contracts/application.ts'
import { searchProjects } from '../../../../contexts/project/contracts/application.ts'

export async function searchResourcesForActor(actor: Principal, query: SearchScope) {
  if (!matchesRequiredSubject(actor.subject, query.subject)) return { status: 'forbidden' } as const
  return searchResources(query, {
    memberships: readAccountMemberships,
    profiles: searchPublicProfileSummaries,
    projects: readProjectList,
    repositories: readRepositoryList,
    directlyGrantedRepositories: readDirectRepositoryList,
  })
}

interface SearchSources {
  repositories: (ownerId: string, subject: string) => Promise<Array<{ id: string; name: string }>>
  projects: (
    ownerId: string,
    subject: string,
  ) => Promise<Array<{ id: string; ownerId: string; title: string; number: number }>>
  memberships: (subject: string) => Promise<Array<{ id: string; name: string }>>
  profiles: (
    subject: string,
    term: string,
    picker?: boolean,
  ) => Promise<Array<{ id: string; displayName: string }>>
  /** Repository supplies summaries for grants outside the actor's account memberships. */
  directlyGrantedRepositories: (
    subject: string,
  ) => Promise<Array<{ id: string; ownerId: string; name: string }>>
}

export async function searchResources(query: SearchScope, sources: SearchSources) {
  return searchResourceDirectory(query, {
    memberships: sources.memberships,
    profiles: sources.profiles,
    directlyGrantedRepositories: sources.directlyGrantedRepositories,
    repositories: (owners, direct) =>
      searchRepositories(query.subject, query.term, owners, sources.repositories, direct),
    projects: (owners) => searchProjects(query.subject, query.term, owners, sources.projects),
  })
}

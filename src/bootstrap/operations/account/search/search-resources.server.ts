import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { findPublicProfiles, readAccountMemberships } from '../collaboration.server.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryList,
} from '../../repository/collaboration.server.ts'
import { searchDirectory } from '../../../../contexts/account/contracts/application.ts'
import type { SearchScope } from '../../../../contexts/account/contracts/application.ts'
import { searchRepositories } from '../../../../contexts/repository/contracts/application.ts'
import { searchProjects } from '../../../../contexts/project/contracts/application.ts'

export async function searchResourcesForActor(actor: Principal, query: SearchScope) {
  if (!matchesRequiredSubject(actor.subject, query.subject)) return { status: 'forbidden' } as const
  if (query.profilesOnly) {
    const rows = await findPublicProfiles(actor.subject, query.term, true)
    return {
      status: 'ok',
      hits: rows.map(({ id, displayName }) => ({
        kind: 'account' as const,
        id,
        title: displayName,
      })),
    } as const
  }
  return searchResources(query, {
    memberships: readAccountMemberships,
    profiles: findPublicProfiles,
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
  profiles: (subject: string, term: string) => Promise<Array<{ id: string; displayName: string }>>
  /** Repository supplies summaries for grants outside the actor's account memberships. */
  directlyGrantedRepositories: (
    subject: string,
  ) => Promise<Array<{ id: string; ownerId: string; name: string }>>
}

export async function searchResources(query: SearchScope, sources: SearchSources) {
  const { subject, term, ownerId } = query
  const [directory, direct] = await Promise.all([
    searchDirectory(query, sources),
    ownerId ? [] : sources.directlyGrantedRepositories(subject),
  ])
  const [repositories, projects] = await Promise.all([
    searchRepositories(subject, term, directory.owners, sources.repositories, direct),
    searchProjects(subject, term, directory.owners, sources.projects),
  ])
  return { status: 'ok', hits: [...repositories, ...projects, ...directory.hits] } as const
}

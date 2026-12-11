import { matching } from '../../../domain/discovery/matching.ts'
import type { SearchHit } from '../../../contracts/index.ts'
import type { SearchScope, SearchSources } from '../../ports/out/search/search-resources.ts'

/** Keeps the best fifty matches after each source without omitting later owners. */
export async function searchResources(
  { subject, term, ownerId }: SearchScope,
  sources: SearchSources,
) {
  const [memberships, profiles, directlyGranted] = await Promise.all([
    ownerId ? [] : sources.memberships(subject),
    ownerId ? [] : sources.profiles(subject, term),
    ownerId ? [] : sources.directlyGrantedRepositories(subject),
  ])
  const organizations = memberships.filter(({ id }) => id.startsWith('organization:'))
  const owners = new Set(ownerId ? [ownerId] : [subject, ...organizations.map(({ id }) => id)])
  let repositories: SearchHit[] = matching(
    directlyGranted
      .filter((repository) => !owners.has(repository.ownerId))
      .map(({ id, ownerId, name }) => ({ kind: 'repository' as const, id, ownerId, title: name })),
    term,
  )
  let projects: SearchHit[] = []
  for (const owner of owners) {
    const [repos, plans] = await Promise.all([
      sources.repositories(owner, subject),
      sources.projects(owner, subject),
    ])
    repositories = matching(
      [
        ...repositories,
        ...repos.map(({ id, name }) => ({
          kind: 'repository' as const,
          id,
          ownerId: owner,
          title: name,
        })),
      ],
      term,
    )
    projects = matching(
      [...projects, ...plans.map((project) => ({ ...project, kind: 'project' as const }))],
      term,
    )
  }
  const hits: SearchHit[] = [
    ...repositories,
    ...projects,
    ...profiles.map(({ id, displayName }) => ({
      kind: 'account' as const,
      id,
      title: displayName,
    })),
    ...matching(
      organizations.map(({ id, name }) => ({ kind: 'organization' as const, id, title: name })),
      term,
    ),
  ]
  return { status: 'ok', hits } as const
}

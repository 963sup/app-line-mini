import { matching } from '../../../domain/search/matching.ts'
import type { SearchHit } from '../../../contracts/index.ts'
import type { SearchScope, SearchSources } from '../../ports/out/search/search-resources.ts'

export async function searchResources(
  { subject, term, ownerId }: SearchScope,
  sources: SearchSources,
) {
  const organizations = ownerId
    ? Promise.resolve([])
    : sources
        .memberships(subject)
        .then((accounts) => accounts.filter(({ id }) => id.startsWith('organization:')))
  const owners = organizations.then((accounts) =>
    ownerId ? [ownerId] : [subject, ...accounts.map(({ id }) => id)],
  )
  const [repositories, projects, profiles, memberships] = await Promise.all([
    owners.then((ids) =>
      Promise.all(
        ids.map(async (id) =>
          (await sources.repositories(id, subject)).map(({ id: repositoryId, name }) => ({
            kind: 'repository' as const,
            id: repositoryId,
            ownerId: id,
            title: name,
          })),
        ),
      ),
    ),
    owners.then((ids) => Promise.all(ids.map((id) => sources.projects(id, subject)))),
    ownerId ? [] : sources.profiles(subject, term),
    organizations,
  ])
  const hits: SearchHit[] = [
    ...matching(repositories.flat(), term),
    ...matching(projects.flat(), term).map((project) => ({ ...project, kind: 'project' as const })),
    ...profiles.map(({ id, displayName }) => ({
      kind: 'account' as const,
      id,
      title: displayName,
    })),
    ...matching(
      memberships.map(({ id, name }) => ({ kind: 'organization' as const, id, title: name })),
      term,
    ),
  ]
  return { status: 'ok', hits } as const
}

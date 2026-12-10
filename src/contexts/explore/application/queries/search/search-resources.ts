import { matching } from '../../../domain/search/matching.ts'
import type { SearchHit } from '../../../contracts/index.ts'
import type { SearchScope, SearchSources } from '../../ports/out/search/search-resources.ts'

/** 搜尋逐一讀取 Owner，兩種資源可並行。同一排序每輪只需保留前五十筆，仍涵蓋最後一個 Owner。 */
export async function searchResources(
  { subject, term, ownerId }: SearchScope,
  sources: SearchSources,
) {
  const [memberships, profiles] = await Promise.all([
    ownerId ? [] : sources.memberships(subject),
    ownerId ? [] : sources.profiles(subject, term),
  ])
  const organizations = memberships.filter(({ id }) => id.startsWith('organization:'))
  const owners = ownerId ? [ownerId] : [subject, ...organizations.map(({ id }) => id)]
  let repositories: SearchHit[] = []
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

import type { SearchScope, SearchSource } from '../ports/out/search-resources.ts'
export async function execute(
  query: SearchScope,
  repositories: SearchSource,
  projects: SearchSource,
) {
  const [repos, plans] = await Promise.all([repositories(query), projects(query)])
  return { status: 'ok', hits: [...repos, ...plans] } as const
}

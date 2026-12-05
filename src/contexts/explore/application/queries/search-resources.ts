import type { SearchScope, SearchSource } from '../ports/out/search-resources.ts'
export async function execute(
  query: SearchScope,
  repositories: SearchSource,
  projects: SearchSource,
  accounts: SearchSource,
) {
  const [repos, plans, people] = await Promise.all([repositories(query), projects(query), accounts(query)])
  return { status: 'ok', hits: [...repos, ...plans, ...people] } as const
}

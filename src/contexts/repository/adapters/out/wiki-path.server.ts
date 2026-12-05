// The original path identifies existing pages as well as pages created after path history was added.
export function wikiPageKey(repository: string, slug: string) {
  return `COALESCE((SELECT path.page_key FROM workspace_wiki_path path WHERE path.repository_id=${repository} AND path.slug=${slug} ORDER BY path.version DESC LIMIT 1),${slug})`
}
export function currentWikiPath(repository: string, pageKey: string) {
  return `COALESCE((SELECT path.slug FROM workspace_wiki_path path WHERE path.repository_id=${repository} AND path.page_key=${pageKey} ORDER BY path.version DESC LIMIT 1),${pageKey})`
}

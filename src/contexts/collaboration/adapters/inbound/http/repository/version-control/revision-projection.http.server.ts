import { revisionFactsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  publicUserIdentity,
  repositoryPaths,
} from '../../../../../contracts/repository-projection.schema.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'

type Revision = {
  id: string
  message: string
  authorId: string
  committedAt: number
  parentId: string | null
  parentIds?: ReadonlyArray<string>
}

/** Resolve only the selected authors. Never infer a public login or email from a private UID. */
export async function revisionPage<T extends Revision>(
  actor: Parameters<typeof revisionFactsForActor>[0],
  scope: { repositoryId: string; ownerId: string },
  request: Request,
  route: RepositoryRoute,
  rows: ReadonlyArray<T>,
) {
  const paths = repositoryPaths(route.owner, route.repo)
  const facts = await revisionFactsForActor(actor, scope, rows)
  if (facts.status !== 'ok') return facts
  const { names, counts } = facts
  const link = (sha: string) => ({
    sha,
    url: paths.url + '/commits/' + encodeURIComponent(sha),
    html_url: paths.html_url + '/commit/' + encodeURIComponent(sha),
  })
  const items = rows.map((row) => {
    const { url, html_url, sha } = link(row.id)
    const login = names.get(row.authorId)
    const author = login ? publicUserIdentity(request, login, row.authorId) : null
    const signature = {
      date: new Date(row.committedAt).toISOString(),
      ...(login && { name: login }),
    }
    const parents = row.parentIds ?? (row.parentId ? [row.parentId] : [])
    return {
      ...row,
      url,
      html_url,
      sha,
      node_id: 'Revision:' + scope.repositoryId + ':' + sha,
      comments_url: url + '/comments',
      author,
      committer: author,
      parents: parents.map(link),
      commit: {
        author: signature,
        committer: signature,
        url,
        message: row.message,
        comment_count: counts.get(sha) ?? 0,
        tree: { sha, url: url + '#snapshot' },
      },
    }
  })
  return { status: 'ok', items } as const
}

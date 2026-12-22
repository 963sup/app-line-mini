import type { Issue } from '../../../../../contracts/repository-client.api.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'

function iso(time?: number) {
  return time === undefined ? null : new Date(time).toISOString()
}
function root(route: RepositoryRoute) {
  return '/' + encodeURIComponent(route.owner) + '/' + encodeURIComponent(route.repo)
}
export function issueResource(request: Request, route: RepositoryRoute, issue: Issue) {
  const { comments, commentCount, issueType, issueFields, ...rest } = issue
  const path = root(route) + '/issues/' + issue.number
  return {
    ...rest,
    node_id: 'Issue:' + issue.id,
    type: issueType ?? null,
    issue_field_values: issueFields ?? [],
    ...(commentCount !== undefined && { comments: commentCount }),
    state: issue.closeReason === null ? ('open' as const) : ('closed' as const),
    state_reason: issue.closeReason,
    url: new URL('/api/repos' + path, request.url).href,
    html_url: new URL(path, request.url).href,
    repository_url: new URL('/api/repos' + root(route), request.url).href,
    comments_url: new URL('/api/repos' + path + '/comments', request.url).href,
    created_at: iso(issue.createdAt),
    updated_at: iso(issue.updatedAt ?? issue.createdAt),
    ...(comments
      ? {
          discussion: comments,
          comments: comments.filter((row) => !row.deleted && !row.moderated).length,
        }
      : {}),
  }
}
export function commentProjection(
  request: Request,
  route: RepositoryRoute,
  number: number,
  row: NonNullable<Issue['comments']>[number],
) {
  const path = root(route) + '/issues/' + number
  if (row.createdAt === undefined) throw Error('Missing comment timestamp')
  const id = encodeURIComponent(row.id)
  return {
    id: row.id,
    node_id: 'IssueComment:' + row.id,
    user: { id: row.authorId, node_id: 'User:' + row.authorId, type: 'User' as const },
    body: row.body,
    url: new URL('/api/repos' + root(route) + '/issues/comments/' + id, request.url).href,
    issue_url: new URL('/api/repos' + path, request.url).href,
    html_url: new URL(path + '#issuecomment-' + id, request.url).href,
    created_at: new Date(row.createdAt).toISOString(),
    updated_at: new Date(row.updatedAt ?? row.createdAt).toISOString(),
  }
}

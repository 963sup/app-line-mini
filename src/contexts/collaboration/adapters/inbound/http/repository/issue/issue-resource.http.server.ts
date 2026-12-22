import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { publicUsernamesForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { publicUserIdentity } from '../../../../../contracts/repository-issue-list-issue-comments.contract.ts'
import type { Issue } from '../../../../../contracts/repository-client.api.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'

function iso(time?: number) {
  return time === undefined ? null : new Date(time).toISOString()
}
function root(route: RepositoryRoute) {
  return '/' + encodeURIComponent(route.owner) + '/' + encodeURIComponent(route.repo)
}
export async function issueActors(request: Request, rows: ReadonlyArray<Issue>) {
  const ids = rows.flatMap((row) =>
    [row.createdBy, row.assigneeId].filter((id): id is string => !!id),
  )
  if (!ids.length) return new Map<string, string>()
  const result = await withPrincipal(request, {}, (actor) => publicUsernamesForActor(actor, ids))
  return result instanceof Map ? result : new Map<string, string>()
}
export function issueResource(
  request: Request,
  route: RepositoryRoute,
  issue: Issue,
  names: ReadonlyMap<string, string>,
) {
  const user = (id?: string | null) => {
    const login = id && names.get(id)
    return login && id ? publicUserIdentity(request, login, id) : null
  }
  const { comments, commentCount, issueType, issueFields, ...rest } = issue
  const path = root(route) + '/issues/' + issue.number
  return {
    ...rest,
    node_id: 'Issue:' + issue.id,
    user: user(issue.createdBy),
    assignee: user(issue.assigneeId),
    events_url: new URL('/api/repos' + path + '/events', request.url).href,
    labels_url: new URL('/api/repos' + path + '/labels', request.url).href + '{/name}',
    closed_at: issue.closeReason === null ? null : iso(issue.closedAt ?? undefined),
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
  login?: string,
) {
  const path = root(route) + '/issues/' + number
  if (row.createdAt === undefined) throw Error('Missing comment timestamp')
  const id = encodeURIComponent(row.id)
  return {
    id: row.id,
    node_id: 'IssueComment:' + row.id,
    user: login ? publicUserIdentity(request, login, row.authorId) : null,
    body: row.body,
    url: new URL('/api/repos' + root(route) + '/issues/comments/' + id, request.url).href,
    issue_url: new URL('/api/repos' + path, request.url).href,
    html_url: new URL(path + '#issuecomment-' + id, request.url).href,
    created_at: new Date(row.createdAt).toISOString(),
    updated_at: new Date(row.updatedAt ?? row.createdAt).toISOString(),
  }
}

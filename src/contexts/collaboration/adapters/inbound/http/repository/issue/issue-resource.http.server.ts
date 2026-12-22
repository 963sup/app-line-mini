import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { publicUsernamesForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { repositoryPaths } from '../../../../../contracts/repository-path.schema.ts'
import { publicUserIdentity } from '../../../../../contracts/repository-projection.schema.ts'
import type { Issue } from '../../../../../contracts/repository-client.api.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'

function iso(time?: number) {
  return time === undefined ? null : new Date(time).toISOString()
}
function root(route: RepositoryRoute) {
  return repositoryPaths(route.owner, route.repo).html_url
}
export async function issueActors(request: Request, rows: ReadonlyArray<Issue>) {
  const ids = rows.flatMap((row) =>
    [row.createdBy, row.assigneeId, row.classification?.milestone?.createdBy].filter(
      (id): id is string => !!id,
    ),
  )
  if (!ids.length) return new Map<string, string>()
  const result = await withPrincipal(request, {}, (actor) => publicUsernamesForActor(actor, ids))
  return result instanceof Map ? result : new Map<string, string>()
}
export function projectLabel(
  collectionUrl: string,
  {
    id,
    name,
    color,
    description,
  }: { id: string; name: string; color: string; description: string },
) {
  return {
    id,
    name,
    color,
    description,
    // Only active, explicitly created labels are returned.
    default: false,
    archived_at: null,
    archived_by: null,
    node_id: 'Label:' + id,
    url: collectionUrl + '?name=' + encodeURIComponent(name),
  }
}
export function projectMilestone(
  request: Request,
  route: RepositoryRoute,
  milestone: NonNullable<NonNullable<Issue['classification']>['milestone']>,
  names: ReadonlyMap<string, string>,
) {
  const api = '/api/repos' + root(route)
  const login = names.get(milestone.createdBy)
  return {
    id: milestone.id,
    node_id: 'Milestone:' + milestone.id,
    number: milestone.number,
    labels_url: new URL(api + '/labels?milestone=' + encodeURIComponent(milestone.id), request.url)
      .href,
    html_url: new URL(root(route) + '/milestones#milestone-' + milestone.number, request.url).href,
    created_at: new Date(milestone.createdAt).toISOString(),
    updated_at: new Date(milestone.updatedAt).toISOString(),
    closed_at: iso(milestone.closedAt ?? undefined),
    creator: login ? publicUserIdentity(request, login, milestone.createdBy) : null,
    open_issues: milestone.openIssues,
    closed_issues: milestone.closedIssues,
    title: milestone.title,
    description: milestone.description,
    state: milestone.state,
    due_on: milestone.dueOn,
    url: new URL(api + '/milestones?state=all&number=' + milestone.number, request.url).href,
  }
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
  const {
    comments,
    commentCount,
    issueType,
    duplicateIssueId,
    workflowStatus,
    issueFields,
    classification,
    repositoryArchived,
    ...rest
  } = issue
  if (issue.createdAt === undefined) throw Error('Missing issue creation time')
  const milestone = classification?.milestone
  const api = '/api/repos' + root(route)
  const path = root(route) + '/issues/' + issue.number
  return {
    ...rest,
    duplicate_issue_id: duplicateIssueId ?? null,
    node_id: 'Issue:' + issue.id,
    user: user(issue.createdBy),
    assignee: user(issue.assigneeId),
    events_url: new URL('/api/repos' + path + '/events', request.url).href,
    labels_url: new URL('/api/repos' + path + '/labels', request.url).href + '{/name}',
    closed_at: issue.closeReason === null ? null : iso(issue.closedAt ?? undefined),
    ...(workflowStatus && { workflow_status: workflowStatus }),
    type: issueType ?? null,
    issue_field_values: issueFields ?? [],
    comments: comments?.filter((row) => !row.deleted && !row.moderated).length ?? commentCount ?? 0,
    locked: repositoryArchived === true,
    labels: (classification?.labels ?? []).map((label) =>
      projectLabel(new URL(api + '/labels', request.url).href, label),
    ),
    milestone: milestone ? projectMilestone(request, route, milestone, names) : null,
    state: issue.closeReason === null ? ('open' as const) : ('closed' as const),
    state_reason: issue.closeReason,
    url: new URL('/api/repos' + path, request.url).href,
    html_url: new URL(path, request.url).href,
    repository_url: new URL('/api/repos' + root(route), request.url).href,
    comments_url: new URL('/api/repos' + path + '/comments', request.url).href,
    created_at: new Date(issue.createdAt).toISOString(),
    updated_at: new Date(issue.updatedAt ?? issue.createdAt).toISOString(),
    ...(comments
      ? {
          discussion: comments,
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

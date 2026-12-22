import { projectFieldValues } from '../domain/project-tracking-project-field.entity.ts'
import { isRetainedProjectItem } from '../domain/project-planning-project-item.entity.ts'
import { matchesExpectedSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { ReadOwner } from './project-access.service.ts'
import type {
  ListOwnedProjects,
  ProjectItem,
  ProjectListSelection,
  ResolveProjectItems,
} from '../ports/outbound/project-list-my-projects.out-port.ts'

/** Personal results are restricted to the principal. Organization lists pin the roster version. */
export async function listMyProjectsForActor(
  subject: string,
  {
    organizationId,
    expectedSubject,
    ...selection
  }: ProjectListSelection & { organizationId?: string; expectedSubject?: string },
  access: ReadOwner,
  list: ListOwnedProjects,
) {
  if (!matchesExpectedSubject(subject, expectedSubject)) return { status: 'forbidden' } as const
  const ownerId = organizationId ?? subject
  const scope = await access(subject, ownerId)
  if (
    !scope ||
    scope.ownerId !== ownerId ||
    (organizationId !== undefined && scope.ownerVersion === null)
  )
    return { status: 'forbidden' } as const
  const { canManage, ownerVersion } = scope
  return {
    status: 'ok' as const,
    projects: await list(ownerId, subject, ownerVersion ?? undefined, selection),
    canCreate: canManage,
    canManage,
    canLinkRepository: canManage,
  }
}

/** Batch each membership page against current source eligibility. Only active visible
 * items participate in the optional graph, across all pages in this snapshot.
 */
export const resolveProjectItems: ResolveProjectItems = async (pages, fields, graph, ports) => {
  const items: Array<ProjectItem> = []
  const archivedItems: Array<ProjectItem> = []
  for await (const page of pages) {
    const ids = page.flatMap(({ item }) => (item.kind === 'issue' ? [item.issueId] : []))
    const visible = await ports.visible(ids, 'project')
    for (const { id, item, ...times } of page) {
      const target = item.archived ? archivedItems : items
      const fieldValues = item.fieldValues && projectFieldValues(fields, item.fieldValues)
      if (item.kind === 'draft') {
        if (!isRetainedProjectItem(item)) continue
        target.push({
          ...times,
          id,
          kind: 'draft',
          title: item.title,
          ...(item.body !== undefined && { body: item.body }),
          ...(item.contentVersion !== undefined && {
            contentVersion: item.contentVersion,
          }),
          ...(fieldValues && { fieldValues }),
        })
        continue
      }
      const issue = visible.get(item.issueId)
      if (issue)
        target.push({
          ...times,
          id,
          kind: 'issue',
          issueId: item.issueId,
          repositoryId: issue.repositoryId,
          repositoryOwnerId: issue.ownerId,
          repositoryName: issue.repositoryName,
          title: issue.title,
          number: issue.number,
          closeReason: issue.closeReason,
          ...(issue.workPosition && { workPosition: issue.workPosition }),
          ...(issue.milestone && { milestone: issue.milestone }),
          ...(fieldValues && { fieldValues }),
        })
    }
  }
  // Read across membership pages, after omitting revoked and archived endpoints.
  if (graph) {
    const ids = items.flatMap((item) => (item.kind === 'issue' ? [item.issueId] : []))
    if (ids.length && ids.length <= ports.graphLimit) {
      const visible = await ports.visible(ids, 'graph')
      for (const item of items) {
        if (item.kind !== 'issue') continue
        const detail = visible.get(item.issueId)?.graph
        if (detail) item.graph = detail
      }
    }
  }
  return { items, archivedItems }
}

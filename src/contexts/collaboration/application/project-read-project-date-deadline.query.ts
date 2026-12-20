import { isValidProjectFieldValue } from '../domain/project-tracking-project-field.entity.ts'
import type { ProjectFieldDefinition } from '../domain/project-tracking-project-field.entity.ts'
import { isRetainedProjectItem, itemDone } from '../domain/project-planning-project-item.entity.ts'
import type { StoredProjectItem } from '../domain/project-planning-project-item.entity.ts'

type DeadlineSource = {
  facts: (
    itemId: string,
    fieldId: string,
  ) => Promise<{
    project: { ownerId: string; number: number; lifecycle?: { closed: boolean } } | undefined
    created: { seconds: number; nanoseconds: number } | undefined
    item: StoredProjectItem | undefined
    field: ProjectFieldDefinition | undefined
  }>
  access: (ownerId: string) => Promise<{ ownerId: string } | undefined>
  issue: (id: string) => Promise<{ title: string; closeReason: string | null } | undefined>
  status: () => Promise<ProjectFieldDefinition | undefined>
}

/** Verify the current viewer and issue at each disclosure, before reading completion status. */
export async function readProjectDateDeadline(
  itemId: string,
  fieldId: string,
  ports: DeadlineSource,
) {
  const { project, created, item, field } = await ports.facts(itemId, fieldId)
  if (
    !project ||
    !created ||
    project.lifecycle?.closed ||
    !isRetainedProjectItem(item) ||
    item.archived ||
    !field ||
    field.retired ||
    field.kind !== 'date'
  )
    return
  if (!(await ports.access(project.ownerId))) return
  const dueOn = item.fieldValues?.find((value) => value.fieldId === fieldId)?.value
  if (typeof dueOn !== 'string' || !isValidProjectFieldValue(field, dueOn)) return
  let title: string
  if (item.kind === 'draft') title = item.title
  else {
    const issue = await ports.issue(item.issueId)
    if (!issue || issue.closeReason !== null) return
    title = issue.title
  }
  if (itemDone(await ports.status(), item)) return
  return {
    identity: JSON.stringify([project.ownerId, created.seconds, created.nanoseconds]),
    ownerId: project.ownerId,
    title: title + ' · ' + field.name,
    dueOn,
    number: project.number,
  }
}

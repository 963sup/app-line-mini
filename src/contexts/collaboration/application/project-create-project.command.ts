import { projectTitle } from '../domain/project-planning-project.aggregate.ts'
import type { ProjectListEntry } from '../ports/outbound/project-list-my-projects.out-port.ts'

export type CreateProjectInput = {
  title: string
  requestId: string
  organizationId?: string
  subject?: string
}

type WriteOwner = { id: string; version?: number }

export async function createProject(
  subject: string,
  input: CreateProjectInput,
  resolveOwner: (subject: string, organizationId?: string) => Promise<WriteOwner | undefined>,
  persist: (
    owner: WriteOwner,
    title: string,
    receipt: ReadonlyArray<string>,
  ) => Promise<Pick<ProjectListEntry, 'id' | 'number' | 'title'> | undefined>,
) {
  if (input.subject !== undefined && input.subject !== subject)
    return { status: 'forbidden' } as const
  const title = projectTitle(input.title)
  if (!title) return { status: 'invalid' } as const
  const owner = await resolveOwner(subject, input.organizationId)
  if (!owner) return { status: 'forbidden' } as const
  // Retain the original request identity for both personal and organization receipts.
  const { organizationId, requestId } = input
  const project = await persist(
    owner,
    title,
    organizationId ? [subject, organizationId, requestId] : [subject, requestId],
  )
  return project?.title === title
    ? ({ status: 'ok', project } as const)
    : ({ status: 'conflict' } as const)
}

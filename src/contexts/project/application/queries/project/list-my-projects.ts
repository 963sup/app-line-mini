import { matchesExpectedSubject } from '../../../../../core/authorization/expected-subject.ts'
import type { ReadOwner } from '../../services/project/project-access.ts'
import type {
  ListOwnedProjects,
  ProjectListEntry,
  ProjectListSelection,
} from '../../ports/out/project/list-my-projects.ts'

export async function listMyProjects(subject: string, list: ListOwnedProjects) {
  return { status: 'ok' as const, projects: await list(subject) }
}

/** Personal results are restricted to the principal. Organization lists pin the roster version. */
export async function listMyProjectsForActor(
  subject: string,
  {
    organizationId,
    expectedSubject,
    ...selection
  }: ProjectListSelection & { organizationId?: string; expectedSubject?: string },
  access: ReadOwner,
  list: (
    ownerId: string,
    subject: string,
    version: number | undefined,
    selection: ProjectListSelection,
  ) => Promise<Array<ProjectListEntry>>,
) {
  if (!matchesExpectedSubject(subject, expectedSubject)) return { status: 'forbidden' } as const
  if (organizationId) {
    const scope = await access(subject, organizationId)
    if (!scope || scope.ownerVersion === null) return { status: 'forbidden' } as const
    const { ownerVersion } = scope
    return {
      ...(await listMyProjects(organizationId, (id) => list(id, subject, ownerVersion, selection))),
      canCreate: scope.canManage,
    }
  }
  return listMyProjects(subject, (id) => list(id, subject, undefined, selection))
}

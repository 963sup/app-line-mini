import { commitAuthorized } from '../../../core/operation/operation-authorized-write.core.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { ProjectOwner, ReadOwner } from './project-access.service.ts'
import type {
  RepositoryLink,
  WriteRepositoryLink,
} from '../ports/outbound/project-manage-repository-links.out-port.ts'

/** Navigation links require a common owner. Issue inclusion does not. */
export async function manageRepositoryLinksForActor(
  subject: string,
  input: RepositoryLink & { subject: string },
  sources: {
    repositoryOwner: (id: string, subject: string) => Promise<string | undefined>
    access: ReadOwner
    write: (subject: string, scope: ProjectOwner) => WriteRepositoryLink
  },
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  const id = await sources.repositoryOwner(input.repositoryId, subject)
  const owner = id && (await sources.access(subject, id))
  if (!owner) return { status: 'not-found' } as const
  return commitAuthorized(input, owner.canManage, sources.write(subject, owner))
}

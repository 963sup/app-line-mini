import { matchesRequiredSubject } from '../../../../../../core/authorization/expected-subject.ts'
import type { ProjectOwner, ReadOwner } from '../../services/project/project-access.ts'
import type {
  RepositoryLink,
  WriteRepositoryLink,
} from '../../ports/out/repository-link/manage-repository-links.ts'

export async function manageRepositoryLinks(
  link: RepositoryLink,
  canManage: boolean,
  write: WriteRepositoryLink,
) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await write(link)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}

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
  return manageRepositoryLinks(input, owner.canManage, sources.write(subject, owner))
}

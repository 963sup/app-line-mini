import { matchesExpectedSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'

/** A current direct grant can disclose a repository without granting entry to its owner's namespace. */
export async function listRepositories<TRow extends { id: string; name: string }>(
  subject: string,
  input: {
    ownerId: string
    subject?: string
    teamId?: string
    repositoryId?: string
    organizationMap?: boolean
  },
  ports: {
    access: (subject: string, id: string) => Promise<{ canManage: boolean } | undefined>
    list: (
      ownerId: string,
      subject: string,
      teamId?: string,
      repositoryId?: string,
      organizationMap?: boolean,
    ) => Promise<Array<TRow>>
  },
) {
  if (!matchesExpectedSubject(subject, input.subject)) return { status: 'forbidden' } as const
  const access = await ports.access(subject, input.ownerId)
  if (
    input.organizationMap &&
    (!access || input.teamId || input.repositoryId || !input.ownerId.startsWith('organization:'))
  )
    return { status: 'forbidden' } as const
  const repositories = await ports.list(
    input.ownerId,
    subject,
    input.teamId,
    input.repositoryId,
    input.organizationMap,
  )
  if (!access && !repositories.length) return { status: 'forbidden' } as const
  return { status: 'ok', canCreate: access?.canManage ?? false, repositories } as const
}

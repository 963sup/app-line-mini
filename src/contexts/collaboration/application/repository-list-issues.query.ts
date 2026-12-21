import type { RepositoryAccessTarget } from '../contracts/repository-public.api.ts'
import { matchesExpectedSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { ListIssues } from '../ports/outbound/repository-list-issues.out-port.ts'

type IssueReadAccess = Omit<RepositoryAccessTarget, 'repositoryId' | 'subject'> & {
  canTriage: boolean
}

/** A hidden owner or missing detail never falls back to the repository list. */
export async function readIssueSelection(
  subject: string,
  input: { ownerId: string; repositoryId: string; expectedSubject?: string; detailNumber?: number },
  sources: {
    access: (id: string, subject: string, ownerId: string) => Promise<IssueReadAccess | undefined>
    list: (
      access: IssueReadAccess,
      id: string,
      subject: string,
      number?: number,
    ) => ReturnType<ListIssues>
  },
) {
  const { ownerId, repositoryId, expectedSubject, detailNumber } = input
  if (!matchesExpectedSubject(subject, expectedSubject)) return { status: 'forbidden' } as const
  const access = await sources.access(repositoryId, subject, ownerId)
  if (!access) return { status: 'not-found' } as const
  const issues = await sources.list(access, repositoryId, subject, detailNumber)
  return detailNumber !== undefined && !issues.length
    ? ({ status: 'not-found' } as const)
    : ({ status: 'ok', canManage: access.canTriage, issues } as const)
}

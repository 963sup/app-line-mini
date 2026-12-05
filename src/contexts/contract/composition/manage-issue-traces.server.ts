import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from '../../repository/composition/access.server.ts'
import { firestoreContracts } from '../adapters/out/firestore-contract.server.ts'
import { execute } from '../application/commands/manage-issue-traces.ts'
import type { IssueTraceIntent } from '../application/ports/out/manage-issue-traces.ts'

export async function perform(
  { subject }: { subject: string },
  {
    subject: expectedSubject,
    repositoryId,
    ...intent
  }: IssueTraceIntent & { subject: string; repositoryId: string },
) {
  if (expectedSubject !== subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(subject, repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(
    intent,
    access.canManage,
    firestoreContracts(db).traceWriter({
      repositoryId,
      ownerId: access.ownerId,
      ownerVersion: access.ownerVersion,
      subject,
    }),
  )
}

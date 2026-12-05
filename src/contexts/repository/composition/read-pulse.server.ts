import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { readRepositoryPulse } from '../adapters/out/firestore-pulse.server.ts'

export function perform(
  { subject }: { subject: string },
  input: { repositoryId: string; days: 7 | 30; subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  return readRepositoryPulse(identityFirestore(), subject, input.repositoryId, input.days)
}

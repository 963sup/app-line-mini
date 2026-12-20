import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readRepositoryPulse } from '../../../dependencies/repository/firestore/repository-pulse.server.ts'

export function readPulseForActor(
  { subject }: Principal,
  input: { repositoryId: string; days: 7 | 30; subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  return readRepositoryPulse(adminFirestore(), subject, input.repositoryId, input.days)
}

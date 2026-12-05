import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { execute, type Command } from '../application/commands/manage-access.ts'
import { firestoreRepositoryAccess } from '../adapters/out/firestore-access.server.ts'

export async function perform(
  { subject }: { subject: string },
  input: Command & { organizationId: string },
) {
  return execute(input, firestoreRepositoryAccess(identityFirestore(), subject, input.organizationId))
}

import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceWriteOwner } from '../../../composition/workspace-access.server.ts'
import { firestoreRepositories } from '../adapters/out/firestore-repository.server.ts'
import { execute } from '../application/commands/set-visibility.ts'
import type { VisibilityChange } from '../application/ports/out/set-visibility.ts'
export async function perform(actor: { subject: string }, input: VisibilityChange) {
  const owner = await workspaceWriteOwner(
    actor.subject,
    input.ownerId === actor.subject ? undefined : input.ownerId,
  )
  return execute(actor.subject, input, owner, firestoreRepositories(identityFirestore()).setVisibility)
}

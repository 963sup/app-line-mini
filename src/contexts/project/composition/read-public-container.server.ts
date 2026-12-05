import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'
import { execute } from '../application/queries/read-public-container.ts'
import type { Locator } from '../application/ports/out/read-public-container.ts'
export async function perform(_actor: undefined, input: Locator) {
  const store = firestoreProjects(identityFirestore())
  return execute(input, (locator) => store.publicSummary(locator.ownerId, Number(locator.number)))
}

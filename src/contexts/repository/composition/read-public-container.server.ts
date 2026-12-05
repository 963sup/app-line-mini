import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositories } from '../adapters/out/firestore-repository.server.ts'
import { execute } from '../application/queries/read-public-container.ts'
import type { Locator } from '../application/ports/out/read-public-container.ts'
export async function perform(_actor: undefined, input: Locator) {
  const store = firestoreRepositories(identityFirestore())
  return execute(input, (locator) => store.publicSummary(locator.ownerId, locator.id))
}

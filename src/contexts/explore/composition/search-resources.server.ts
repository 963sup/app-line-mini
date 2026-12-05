import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreSearch } from '../adapters/out/firestore-search.server.ts'
import { execute } from '../application/queries/search-resources.ts'
import type { SearchScope } from '../application/ports/out/search-resources.ts'
export async function perform(actor: { subject: string }, query: SearchScope) {
  if (actor.subject !== query.subject) return { status: 'forbidden' } as const
  const sources = firestoreSearch(identityFirestore())
  return execute(query, sources.repositories, sources.projects, sources.accounts)
}

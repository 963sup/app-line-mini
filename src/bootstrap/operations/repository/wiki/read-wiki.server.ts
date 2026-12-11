import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { readWiki } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/wiki.server.ts'
export async function readWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { slug?: string; version?: number },
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return readWiki(
    firestoreWiki(db, { ...access, repositoryId: intent.repositoryId, subject: actor.subject })
      .reader,
    intent.slug,
    intent.version,
  )
}

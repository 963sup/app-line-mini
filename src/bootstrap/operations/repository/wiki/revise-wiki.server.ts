import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { reviseWiki } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/wiki.server.ts'
import type { WikiEdit } from '../../../../contexts/repository/contracts/application.ts'
export async function reviseWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & WikiEdit,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return reviseWiki(
    access.canManage,
    intent,
    firestoreWiki(db, { ...access, repositoryId: intent.repositoryId, subject: actor.subject })
      .save,
  )
}

import type { LabelTarget } from '../domain/label.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { execute } from '../application/queries/read-labels.ts'
import { firestoreClassifications } from '../adapters/out/firestore-classifications.server.ts'
export async function perform(
  actor: { subject: string },
  intent: { subject: string; repositoryId: string } & { target?: LabelTarget },
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(firestoreClassifications(db, { ...access, repositoryId: intent.repositoryId, subject: actor.subject }).listLabels, intent.target)
}

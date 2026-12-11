import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { manageViews } from '../../../../contexts/project/contracts/application.ts'
import type { ViewAction } from '../../../../contexts/project/contracts/application.ts'
export async function manageViewsForActor(
  { subject }: Principal,
  input: ViewAction & { subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const store = firestoreProjects(adminFirestore())
  const ownerId = (await store.read(input.projectId))?.ownerId
  const scope = ownerId && (await readResourceOwnerAccess(subject, ownerId))
  if (!scope) return { status: 'not-found' } as const
  return manageViews(input, scope.canManage, store.writeView(scope))
}

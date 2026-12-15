import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { manageDraft } from '../../../../contexts/project/contracts/application.ts'
import type { DraftChange } from '../../../../contexts/project/contracts/application.ts'

export async function manageDraftForActor(
  { subject }: Principal,
  input: DraftChange & { subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const store = firestoreProjects(adminFirestore())
  const ownerId = (await store.read(input.projectId))?.ownerId
  const scope = ownerId && (await readResourceOwnerAccess(subject, ownerId))
  if (!scope) return { status: 'not-found' } as const
  return manageDraft(input, scope.canManage, store.writeDraft(scope))
}

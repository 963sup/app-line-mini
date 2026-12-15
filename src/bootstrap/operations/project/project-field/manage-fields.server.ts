import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { manageFields } from '../../../../contexts/project/contracts/application.ts'
import type { FieldAction } from '../../../../contexts/project/contracts/application.ts'

export async function manageFieldsForActor(
  { subject }: Principal,
  input: FieldAction & { subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const store = firestoreProjects(adminFirestore())
  const ownerId = (await store.read(input.projectId))?.ownerId
  const scope = ownerId && (await readResourceOwnerAccess(subject, ownerId))
  if (!scope) return { status: 'not-found' } as const
  return manageFields(input, scope.canManage, store.writeField(subject, scope))
}

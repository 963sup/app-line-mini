import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { PointsInput } from '../../../contexts/points/contracts/operations/points/points.contract.ts'
import {
  createPointsProgram,
  changePoints,
  readPoints,
} from '../../../contexts/points/contracts/application.ts'
import { evaluateResourceOwnerAccess } from '../../../contexts/iam/contracts/application.ts'
import { accountUserExists, readAccountOwnership } from '../account/collaboration.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { firestorePoints } from '../../../infrastructure/persistence/points/firestore/points.server.ts'

/** Resolve current IAM and Account facts in the same snapshot as the Points use case. */
export async function pointsForActor(
  { subject }: Principal,
  input: PointsInput,
  db = adminFirestore(),
) {
  if (
    !matchesRequiredSubject(subject, input.expectedSubject) ||
    !input.organizationId.startsWith('organization:') ||
    subject === input.organizationId
  )
    return { status: 'forbidden' } as const
  const userId = input.action === 'create' ? subject : input.userId
  const now = Date.now()
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const facts = await readAccountOwnership(input.organizationId, scope)
      const actorAccess = evaluateResourceOwnerAccess(subject, input.organizationId, facts)
      if (!actorAccess || !(await accountUserExists(scope, subject)))
        return { status: 'forbidden' } as const
      const targetAccess =
        userId === input.organizationId
          ? undefined
          : evaluateResourceOwnerAccess(userId, input.organizationId, facts)
      const access = {
        actorId: subject,
        organizationId: input.organizationId,
        member: true,
        canManage: actorAccess.canManage,
        targetMember:
          !!targetAccess && (userId === subject || (await accountUserExists(scope, userId))),
      }
      const store = firestorePoints(db, tx, input.organizationId)
      if (input.action === 'create') return createPointsProgram(input.name, access, store, now)
      if (input.action === 'read') {
        const result = await readPoints(userId, access, store, input.beforeVersion)
        return result.status === 'ok'
          ? { ...result, members: access.canManage ? [...(facts?.members ?? [])] : [] }
          : result
      }
      return changePoints(userId, input, access, store, now)
    }),
  )
}

import { firestoreOwnership } from '../../account/composition/persistence.server.ts'
import { mayManageOwners } from '../../iam/composition/account-access.server.ts'
import { repositoryEventBus } from '../../../composition/repository-event-bus.server.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import type { AttendanceInput } from '../contracts/attendance.ts'
import { attendance } from '../adapters/out/firestore-attendance.server.ts'
import { firestoreRepositories } from './persistence.server.ts'

export function perform({ subject }: { subject: string }, input: AttendanceInput) {
  const db = identityFirestore()
  const { ownerId, repositoryId } = input
  return attendance(db, async (tx) => {
    const repository = await firestoreRepositories(db).readable(repositoryId, subject, tx)
    if (repository?.ownerId !== ownerId) return
    const owner = await firestoreOwnership(db).read(ownerId, tx)
    if (!owner?.members.includes(subject)) return
    return { canManage: mayManageOwners(subject, owner), archived: repository.archived === true }
  }, repositoryEventBus(db), subject, input)
}

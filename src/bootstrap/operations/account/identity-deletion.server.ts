/** @publicServerContract */
import { deleteFirebaseUser } from '../../../infrastructure/integrations/firebase/admin/auth/identity.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { identityDeletions } from '../../../infrastructure/persistence/account/firestore/identity-deletions.server.ts'
import { stageFirestoreProfileRemoval } from '../../dependencies/account/firestore/profile.server.ts'
import {
  deliverIdentityDeletion,
  type IdentityDeletionDelivery,
} from '../../../contexts/account/contracts/application.ts'

function report(error: unknown) {
  console.error(
    'Firebase Auth account cleanup pending',
    error instanceof Error ? error.name : typeof error,
  )
}

async function processDeletion(uid: string, delivery: IdentityDeletionDelivery) {
  try {
    const result = await deliverIdentityDeletion(uid, delivery)
    if (result.status !== 'retry') return true
    report(result.error)
  } catch (error) {
    report(error)
  }
  return false
}

export async function removeFirestoreProfile(uid: string) {
  if (!(await stageFirestoreProfileRemoval(uid))) return false
  await processDeletion(uid, {
    ...identityDeletions(adminFirestore()),
    deleteIdentity: deleteFirebaseUser,
  })
  return true
}

export async function retryIdentityDeletions(): Promise<number> {
  const jobs = identityDeletions(adminFirestore())
  const delivery = { ...jobs, deleteIdentity: deleteFirebaseUser }
  const results = await Promise.all((await jobs.due()).map((uid) => processDeletion(uid, delivery)))
  return results.filter((succeeded) => !succeeded).length
}

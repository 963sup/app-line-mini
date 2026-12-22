/** @publicServerContract */
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { deleteFirebaseUser } from '../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { identityDeletions } from '../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-identity-deletions.server.ts'
import { stageFirestoreProfileRemoval } from '../../dependencies/account/firestore/account-profile.server.ts'
import {
  deleteOwnProfile,
  removeProfileWithIdentity,
  retryIdentityDeletionJobs,
} from '../../../contexts/governance/contracts/iam-application.api.ts'

function report(error: unknown) {
  console.error(
    'Firebase Auth account cleanup pending',
    error instanceof Error ? error.name : typeof error,
  )
}

/**
 * Bind the Account staging and durable Firebase Auth delivery capabilities.
 */
function removeFirestoreProfile(uid: string) {
  return removeProfileWithIdentity(
    uid,
    stageFirestoreProfileRemoval,
    {
      ...identityDeletions(adminFirestore()),
      deleteIdentity: deleteFirebaseUser,
    },
    report,
  )
}

export function retryIdentityDeletions(): Promise<number> {
  const jobs = identityDeletions(adminFirestore())
  return retryIdentityDeletionJobs(
    jobs.due.bind(jobs),
    { ...jobs, deleteIdentity: deleteFirebaseUser },
    report,
  )
}

export async function deleteProfileForActor(
  { subject }: Principal,
  command: { confirm: true; expectedSubject: string },
) {
  return deleteOwnProfile(subject, command, removeFirestoreProfile)
}

import type { Firestore } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { changeAccessInvitation } from '../../../../contexts/iam/contracts/application.ts'
import type { InvitationRepositories } from '../../../../contexts/iam/contracts/application.ts'
import { firestoreInvitations as sourceInvitations } from '../../../../infrastructure/persistence/iam/firestore/invitations.server.ts'
import {
  accountUserExists,
  joinInvitedAccount,
  publishAccountAccessChange,
  readAccountOwnership,
} from '../../../operations/account/collaboration.server.ts'
import { affiliatedOrganizations } from '../../../operations/account/enterprise-organizations.server.ts'

/** Compose the IAM command with its own atomic store and source Account/Repository capabilities. */
export function firestoreInvitations(
  db: Firestore,
  repositories: InvitationRepositories<TransactionScope>,
) {
  const source = sourceInvitations(
    {
      accountUserExists,
      joinInvitedAccount,
      publishAccountAccessChange,
      readAccountOwnership,
      affiliatedOrganizations,
    },
    db,
    repositories,
  )
  return {
    query: source.query,
    command: (
      subject: Parameters<typeof changeAccessInvitation>[0],
      command: Parameters<typeof changeAccessInvitation>[1],
    ) => source.command(subject, command, changeAccessInvitation),
  }
}

import type { AdminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import {
  changeAccessInvitation,
  readInvitations,
} from '../../../../contexts/governance/contracts/iam-application.api.ts'
import type {
  InvitationCommand,
  InvitationQuery,
  InvitationRepositories,
  InvitationSources,
} from '../../../../contexts/governance/contracts/iam-application.api.ts'
import {
  invitationRows,
  invitationSnapshot,
} from '../../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-invitations.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  accountUserExists,
  joinInvitedAccount,
  publishAccountAccessChange,
  readAccountOwnership,
} from '../../../operations/account/account-collaboration.server.ts'
import { governedAccountIds } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-governance.server.ts'

/** Read-only views and atomic grants each bind all providers to a single attempt. */
export function firestoreInvitations(
  db: AdminFirestore,
  repositories: InvitationRepositories<TransactionScope>,
) {
  function sources(scope: TransactionScope): InvitationSources {
    return {
      userExists: (uid) => accountUserExists(scope, uid),
      ownership: (id) => readAccountOwnership(id, scope),
      inspect: (actor, ownerId, repositoryId) =>
        repositories.inspectInvitationRepository(scope, actor, ownerId, repositoryId),
    }
  }
  return {
    query: (subject: string, input: InvitationQuery) =>
      readFirestoreSnapshot(db, (scope) =>
        readInvitations(
          subject,
          input,
          {
            ...sources(scope),
            list: (field, id) => invitationRows(scope, field, id),
            organizations: (id) => governedAccountIds(scope, id),
            collaborators: (id) => repositories.repositoryDirectCollaborators(scope, id),
          },
          Date.now(),
        ),
      ),
    command: (subject: string, input: InvitationCommand) =>
      firestoreUnitOfWork(db).run((scope) => {
        const now = Date.now()
        const { current, usedAttempt, record } = invitationSnapshot(scope, input)
        return changeAccessInvitation(subject, input, current, now, {
          ...sources(scope),
          permitsDirectRole: repositories.permitsDirectRole,
          usedAttempt,
          record,
          publishAccessChange: (id) => publishAccountAccessChange(scope, id),
          joinAccount: (ownerId, uid, version) => joinInvitedAccount(scope, ownerId, uid, version),
          acceptRepository: (invite, repositoryId, version) =>
            repositories.acceptRepositoryInvitation(
              scope,
              invite.inviter,
              invite.ownerId,
              repositoryId,
              invite.uid,
              version,
              invite.role,
            ),
        })
      }),
  }
}

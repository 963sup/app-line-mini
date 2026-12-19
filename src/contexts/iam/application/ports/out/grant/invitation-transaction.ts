import type { AccessInvitation } from '../../../../domain/relationship/invitation.ts'
import type { InvitationRepositories } from './invitation-repositories.ts'
import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'

type RepositorySources = InvitationRepositories<TransactionScope>

/** All facts in one evaluation belong to the same read snapshot or write attempt. */
export type InvitationSources = {
  userExists: (uid: string) => Promise<boolean>
  ownership: (ownerId: string) => Promise<
    | {
        id: string
        version: number
        members: ReadonlyArray<string>
        directOwners: ReadonlyArray<string>
      }
    | undefined
  >
  inspect: (
    actor: string,
    ownerId: string,
    repositoryId: string,
  ) => ReturnType<RepositorySources['inspectInvitationRepository']>
}

export type InvitationDirectory = InvitationSources & {
  list: (
    field: 'uid' | 'ownerId',
    value: string,
  ) => Promise<Array<{ id: string; invitation: AccessInvitation }>>
  organizations: (enterpriseId: string) => Promise<Array<string>>
  collaborators: (ownerId: string) => ReturnType<RepositorySources['repositoryDirectCollaborators']>
}

/** Record a decision in the same attempt as its source grant and access notifications. */
export type InvitationTransaction = InvitationSources & {
  permitsDirectRole: RepositorySources['permitsDirectRole']
  usedAttempt: (attempt: string) => Promise<boolean>
  record: (invitation: AccessInvitation, previous?: AccessInvitation) => void
  publishAccessChange: (id: string) => void
  joinAccount: (ownerId: string, uid: string, version: number) => Promise<boolean>
  acceptRepository: (
    invitation: AccessInvitation,
    repositoryId: string,
    version: number,
  ) => ReturnType<RepositorySources['acceptRepositoryInvitation']>
}

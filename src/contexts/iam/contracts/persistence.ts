export type { InvitationRepositories } from '../application/ports/out/grant/invitation-repositories.ts'
export { mayManageOwners } from '../domain/authorization/effective-owner.ts'
export type {
  AccessInvitation,
  InvitationTarget,
} from '../domain/access-invitation/access-invitation.ts'
export {
  hasInvitationAuthority,
  invitationState,
} from '../domain/access-invitation/access-invitation.ts'

/** Pure IAM policies used by source adapters with the current authorization facts. */
export {
  canReadPublicRepositorySummary,
  canReadRepository,
  effectiveRepositoryPermission,
  type EffectiveRepositoryPermission,
  repositoryTeamIncarnations,
} from '../domain/authorization/repository-permission.ts'
export {
  evaluateResourceOwnerAccess,
  effectiveMembership,
  enterpriseMembershipTeams,
  isAccountMember,
} from '../domain/authorization/effective-owner.ts'

export { canEnterAccount } from '../domain/authorization/can-enter-account.ts'
export { canEnterTeam } from '../domain/authorization/can-enter-team.ts'

export type { InvitationTransaction } from '../application/ports/out/grant/invitation-transaction.ts'

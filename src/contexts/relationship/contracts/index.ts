/** Pure relationship semantics; consumers retain source authorization and transactions. */
export { canEnterAccount } from '../domain/relationship/access-account-entry.ts'
export { canEnterTeam } from '../domain/relationship/access-team-entry.ts'
export { canReadAccount, canReadPublicProfile } from '../domain/relationship/access-account.ts'
export {
  canReadPublicRepositorySummary,
  canReadRepository,
  effectiveRepositoryPermission,
  repositoryTeamIncarnations,
  type RepositoryAccessFacts,
} from '../domain/relationship/permission.ts'
export { evaluateResourceOwnerAccess } from '../domain/relationship/access-owner.ts'
export {
  isRepositoryRole,
  repositoryRoles,
  type RepositoryRole,
  type RepositoryBasePermission,
} from '../domain/relationship/role.ts'
export {
  invitationState,
  hasInvitationAuthority,
  newInvitation,
  type AccessInvitation,
  type InvitationTarget,
} from '../domain/relationship/invitation.ts'
export {
  effectiveMembership,
  enterpriseMembershipTeams,
  isAccountMember,
  updateTeamMembership,
  type TeamMembership,
} from '../domain/relationship/membership.ts'
export {
  initialGovernance,
  preservesOwner,
  mayManageOwners,
  changeOwnership,
  type GovernanceState,
  type OwnershipFacts,
  type OwnershipAction,
} from '../domain/relationship/ownership.ts'
export { type Team } from '../domain/relationship/team.ts'
export {
  changeEnterpriseAffiliation,
  type AffiliationChange,
  type EnterpriseAffiliation,
} from '../domain/relationship/affiliation.ts'
export { permitsTeamParent, reparentTeam } from '../domain/relationship/hierarchy.ts'
export { governedAccountKind } from '../domain/relationship/governance-namespace.ts'
export { permitsIssueRelation } from '../domain/relationship/issue-hierarchy.ts'
export { listIssueParticipants } from '../domain/relationship/collaboration.ts'
export { isAssignedTo, type IssueAssignment } from '../domain/relationship/assignment.ts'

export { mentionedTeamMembers, teamMentionKeys } from '../domain/membership/team-mentions.ts'
export type { EligibilityCommand } from '../application/ports/in/membership/change-owner-eligibility.ts'
export { setMembershipVisibility } from '../application/commands/membership/change-owner-eligibility.ts'
export type { MembershipCommand } from '../application/ports/in/membership/change-team-membership.ts'
export { changeTeamMembership } from '../application/commands/membership/change-team-membership.ts'
export type { MembersQuery } from '../application/queries/membership/read-members.ts'
export { readMembers } from '../application/queries/membership/read-members.ts'
export { canEnterAccount, canEnterTeam } from '../domain/membership/access-directory.ts'
export { canReadAccount, canReadPublicProfile } from '../domain/account/access-account.ts'
export { evaluateResourceOwnerAccess } from '../domain/ownership/access-owner.ts'
export { isAccountMember } from '../domain/membership/membership.ts'
export { mayManageOwners } from '../domain/ownership/ownership.ts'

export type { AccountDirectory } from '../application/ports/out/directory/list-my-accounts.ts'
export { visibleTeams } from '../application/queries/team/visible-teams.ts'
export type { OwnershipRequest } from '../application/ports/in/ownership/manage-owners.ts'
export { manageOwners } from '../application/commands/ownership/manage-owners.ts'
export type { TeamCommand } from '../application/ports/in/team/manage-teams.ts'
export { manageTeams } from '../application/commands/team/manage-teams.ts'
export type { TeamManagement } from '../application/ports/out/team/manage-teams.ts'
export { listMyAccounts } from '../application/queries/directory/list-my-accounts.ts'
export { readAccount } from '../application/queries/directory/read-account.ts'
export {
  accountOwnershipFacts,
  ownershipServices,
} from '../application/services/ownership/ownership.ts'

export { joinInvitedMembership } from '../application/services/ownership/ownership.ts'

export { reviewTrial } from '../application/commands/enterprise/review-trial.ts'
export {
  changeUsername,
  type UsernameChange,
} from '../application/commands/username/change-username.ts'
export {
  boundUsername,
  readUsername,
  resolveUsername,
} from '../application/queries/username/read-username.ts'
export type { UsernameTarget } from '../domain/username/username.ts'
export { listAddresses } from '../application/queries/username/list-addresses.ts'
export { accessSlug, accessAccountSlug } from '../application/commands/username/slug.ts'
export {
  slugTarget,
  addressBatchLimit,
  type AddressTarget,
  type PublicAddress,
  type ChildScope,
} from '../domain/username/address.ts'

export {
  searchDirectory,
  type SearchScope,
} from '../application/queries/directory/search-directory.ts'
export {
  readPublicAccountSummary,
  readAddressSummary,
} from '../application/queries/directory/read-public-summary.ts'
export {
  readResourceOwnerAccess,
  resolveResourceWriteOwner,
} from '../application/services/ownership/ownership.ts'
export {
  applyTrialEvent,
  mayDeliverTrial,
} from '../application/commands/enterprise/review-trial.ts'
export { readAccountGovernance } from '../application/queries/ownership/read-account-governance.ts'
export { searchResourceDirectory } from '../application/queries/directory/search-directory.ts'
export {
  stageAccountRemoval,
  readOwnershipFacts,
  readOwnershipFactsById,
} from '../application/services/ownership/ownership.ts'
export { claimUsername } from '../application/commands/username/change-username.ts'
export { lookupManagedUsername } from '../application/queries/username/read-username.ts'
export { operateAccountSlug } from '../application/commands/username/slug.ts'

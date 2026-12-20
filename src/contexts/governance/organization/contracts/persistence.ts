export { affiliationChange } from '../domain/structure/affiliation.ts'
export { nextLinkVersions } from '../domain/structure/repository-links.ts'
export { mayManageOwners } from '../domain/ownership/ownership.ts'

/** Pure Organization policies used by source adapters with the current authorization facts. */
export { repositoryTeamIncarnations } from '../domain/structure/team-eligibility.ts'
export { evaluateResourceOwnerAccess } from '../domain/ownership/access-owner.ts'
export {
  effectiveMembership,
  enterpriseMembershipTeams,
  isAccountMember,
} from '../domain/membership/membership.ts'
export type { AccountAccess } from '../application/ports/out/directory/read-account.ts'
export { retainedPublicMembers } from '../domain/membership/disclosure.ts'
export { validTeamRoster, disclosedTeams } from '../domain/account/team.ts'
export type { Team } from '../domain/account/team.ts'
export type { OwnershipFacts } from '../domain/ownership/ownership.ts'
export { governedAccountKind } from '../domain/account/governance-namespace.ts'
export { initialGovernance, type GovernanceState } from '../domain/account/governance-state.ts'
export { preservesOwner } from '../domain/ownership/ownership.ts'
export {
  governanceCreationKind,
  permitsGovernancePatch,
  type GovernedAccount,
} from '../domain/account/governed-account.ts'
export { canEstablishEnterprise } from '../domain/account/organization.ts'
export type { Organization } from '../domain/account/organization.ts'
export type { User } from '../domain/account/user.ts'
export type { UsernameStore } from '../application/ports/out/username/username-store.ts'
export type { UsernameTarget, UsernameReceipt } from '../domain/username/username.ts'
export type { SlugStore } from '../application/ports/out/username/slug-store.ts'
export { slugTarget, type ChildScope } from '../domain/username/address.ts'
export { initialAddress } from '../domain/username/address.ts'
export {
  changedIds,
  teamAccessChanges,
  retainedTeams,
  accessChangeRecipients,
  membershipDirectory,
} from '../domain/account/governed-account.ts'
export { isEnterpriseRoster, type EnterpriseTeam } from '../domain/account/enterprise.ts'

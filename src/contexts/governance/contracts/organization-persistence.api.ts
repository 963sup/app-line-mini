export { affiliationChange } from '../domain/organization-structure-affiliation.model.ts'

export { mayManageOwners } from '../domain/organization-ownership.model.ts'

/** Pure Organization policies used by source adapters with the current authorization facts. */
export { repositoryTeamIncarnations } from '../domain/organization-structure-team-eligibility.policy.ts'
export { evaluateResourceOwnerAccess } from '../domain/organization-ownership-access-owner.policy.ts'
export {
  effectiveMembership,
  enterpriseMembershipTeams,
  isAccountMember,
} from '../domain/organization-membership.model.ts'

export { retainedPublicMembers } from '../domain/organization-membership-disclosure.policy.ts'
export { validTeamRoster, disclosedTeams } from '../domain/organization-account-team.model.ts'
export type { Team } from '../domain/organization-account-team.model.ts'
export type { OwnershipFacts } from '../domain/organization-ownership.model.ts'
export { governedAccountKind } from '../domain/organization-account-governance-namespace.model.ts'
export {
  initialGovernance,
  type GovernanceState,
} from '../domain/organization-account-governance-state.model.ts'
export { preservesOwner } from '../domain/organization-ownership.model.ts'
export {
  governanceCreationKind,
  permitsGovernancePatch,
  type GovernedAccount,
} from '../domain/organization-account-governed-account.model.ts'
export { canEstablishEnterprise } from '../domain/organization-account-organization.model.ts'
export type { Organization } from '../domain/organization-account-organization.model.ts'
export type { User } from '../domain/organization-account-user.model.ts'
export type { UsernameStore } from '../application/organization-username-store.out-port.ts'
export type { UsernameTarget } from '../domain/organization-username.model.ts'
export type { SlugStore } from '../application/organization-slug-store.out-port.ts'
export { slugTarget, type ChildScope } from '../domain/organization-username-address.model.ts'
export { initialAddress } from '../domain/organization-username-address.model.ts'
export {
  changedIds,
  teamAccessChanges,
  retainedTeams,
  accessChangeRecipients,
  membershipDirectory,
} from '../domain/organization-account-governed-account.model.ts'
export { isEnterpriseRoster } from '../domain/organization-account-enterprise.model.ts'

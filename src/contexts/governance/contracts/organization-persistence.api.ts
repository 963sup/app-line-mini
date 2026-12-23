export { retainedApprovals } from '../domain/organization-structure-admission.policy.ts'
export { affiliationChange } from '../domain/organization-structure-affiliation.policy.ts'

export { mayManageOwners } from '../domain/organization-ownership.policy.ts'

/** Pure Organization policies used by source adapters with the current authorization facts. */
export { repositoryTeamIncarnations } from '../domain/organization-structure-team-eligibility.policy.ts'
export { evaluateResourceOwnerAccess } from '../domain/organization-ownership-access-owner.policy.ts'
export {
  effectiveMembership,
  enterpriseMembershipTeams,
  isAccountMember,
} from '../domain/organization-membership.aggregate.ts'

export { retainedPublicMembers } from '../domain/organization-membership-disclosure.policy.ts'
export { validTeamRoster } from '../domain/organization-account-team-roster.specification.ts'
export { disclosedTeams } from '../domain/organization-account-team-disclosure.policy.ts'
export type { Team } from '../domain/organization-account-team.entity.ts'
export type { OwnershipFacts } from '../domain/organization-ownership.policy.ts'
export { organizationLoginCandidates } from '../domain/organization-account-initial-login.policy.ts'
export { governedAccountKind } from '../domain/organization-account-governance-namespace.vo.ts'
export {
  initialGovernance,
  type GovernanceState,
} from '../domain/organization-account-governance-state.aggregate.ts'
export { preservesOwner } from '../domain/organization-ownership.policy.ts'
export {
  governanceCreationKind,
  permitsGovernancePatch,
  type GovernedAccount,
} from '../domain/organization-account-governed-account.entity.ts'
export { canEstablishEnterprise } from '../domain/organization-account-organization.entity.ts'
export type { Organization } from '../domain/organization-account-organization.entity.ts'
export type { User } from '../domain/organization-account-user.entity.ts'
export { currentOwnerLogin } from '../ports/outbound/organization-username-store.out-port.ts'
export type { UsernameStore } from '../ports/outbound/organization-username-store.out-port.ts'
export type { UsernameTarget } from '../domain/organization-account-addressing.aggregate.ts'
export type { SlugStore } from '../ports/outbound/organization-slug-store.out-port.ts'
export { slugTarget, type ChildScope } from '../domain/organization-username-address.vo.ts'
export { initialAddress } from '../domain/organization-username-address.vo.ts'
export {
  changedIds,
  teamAccessChanges,
  retainedTeams,
  accessChangeRecipients,
  membershipDirectory,
} from '../domain/organization-account-governed-account.entity.ts'
export { isEnterpriseRoster } from '../domain/organization-account-enterprise.entity.ts'

export {
  namespaceEntry,
  parseUsername,
} from '../domain/organization-account-addressing.aggregate.ts'
export { parseSlug } from '../../../core/resource/resource-location.core.ts'

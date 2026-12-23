import type { RepositoryLink } from '../domain/organization-structure-repository-links.policy.ts'
import type { Account } from '../domain/organization-account-governed-account.entity.ts'
import type { GovernanceState } from '../domain/organization-account-governance-state.aggregate.ts'
import type { Team } from '../domain/organization-account-team.entity.ts'
import type { Organization } from '../domain/organization-account-organization.entity.ts'

export type AccountDirectoryEntry = {
  id: string
  name: string
  kind: Account['kind']
  enterpriseId?: string
  /** Current organization-derived qualification on an already visible enterprise. */
  hasOrganizationMembership?: boolean
  isOwner?: boolean
  viaEnterpriseTeam?: boolean
  teamCreationVersion?: number
  membersCanCreateTeams?: boolean
  canCreateEnterprise?: boolean
}

/** Public team projection, without the private member roster. */
export type TeamSummary = Pick<
  Team,
  | 'id'
  | 'name'
  | 'ownerAccountId'
  | 'parentTeamId'
  | 'visible'
  | 'description'
  | 'defaultRepositoryRole'
> & {
  createdAt?: number
  updatedAt?: number
  incarnation?: string
  membersCount?: number
  notifications?: boolean
  reviews?: Array<{
    child: string
    parent: string
    childName: string
    parentName: string
    cancel: boolean
  }>
  candidates?: Array<{ id: string; name: string }>
  maintainerVersion?: number
}

/** Public governance facts for source authorization; never the writable aggregate. */
export type AccountOwnershipFacts = { id: string } & Pick<
  GovernanceState,
  'version' | 'members' | 'directOwners'
> &
  Pick<
    Organization,
    'enterpriseId' | 'enterpriseAffiliationVersion' | 'repositoryBasePermission'
  > & {
    repositoryLinks?: Array<RepositoryLink>
    teams?: Array<
      Pick<
        Team,
        | 'id'
        | 'name'
        | 'ownerAccountId'
        | 'members'
        | 'incarnation'
        | 'parentTeamId'
        | 'visible'
        | 'defaultRepositoryRole'
      >
    >
  }

export {
  isAccountId,
  usernameTarget,
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
  organizationScope,
  parseAccountSelectionSearch,
} from './organization-account-selection.schema.ts'

export type {
  TrialCase,
  TrialIntent,
  TrialParticipants,
} from '../ports/inbound/organization-review-trial.in-port.ts'

/** Platform identities, resolved by the server. */

/** Pure relationship semantics; consumers retain source authorization and transactions. */

export { canReadPublicProfile } from '../domain/organization-account-access-account.policy.ts'

export { isAccountMember } from '../domain/organization-membership.aggregate.ts'

export { mayManageOwners, type OwnershipFacts } from '../domain/organization-ownership.policy.ts'

export { directoryOwners } from '../domain/organization-account-directory-owners.policy.ts'
export { governedAccountKind } from '../domain/organization-account-governance-namespace.vo.ts'
export { trialRecipient } from '../domain/organization-account-verification.entity.ts'
export { isTrialParticipant } from '../domain/organization-account-verification.entity.ts'

export {
  repositoryTeamIncarnations,
  type RepositoryAccessFacts,
} from '../domain/organization-structure-team-eligibility.policy.ts'

export { decideUsername } from '../domain/organization-account-addressing.aggregate.ts'

export { usernameBindings } from '../ports/outbound/organization-username-store.out-port.ts'

export type { OwnershipSnapshot } from '../domain/organization-ownership.policy.ts'

export type { UsernameStore } from '../ports/outbound/organization-username-store.out-port.ts'

/** Compare the titles and stable IDs of directory hits. */
export type TitledResource = { id: string; title: string }

export function compareByTitle(a: TitledResource, b: TitledResource) {
  return a.title.toLowerCase().localeCompare(b.title.toLowerCase()) || a.id.localeCompare(b.id)
}

export {
  membershipSchemas,
  organizationOwnerIdentity,
  publicUserIdentity,
} from './organization-membership-rest.schema.ts'

import type { RepositoryLink } from '../domain/organization-structure-repository-links.model.ts'
import type { Account } from '../domain/organization-account-governed-account.model.ts'
import type { GovernanceState } from '../domain/organization-account-governance-state.model.ts'
import type { Team } from '../domain/organization-account-team.model.ts'
import type { Organization } from '../domain/organization-account-organization.model.ts'

export type AccountDirectoryEntry = {
  id: string
  name: string
  kind: Account['kind']
  enterpriseId?: string
  /** Current organization-derived qualification on an already visible enterprise. */
  hasOrganizationMembership?: boolean
  viaEnterpriseTeam?: boolean
  teamCreationVersion?: number
  membersCanCreateTeams?: boolean
  canCreateEnterprise?: boolean
}

/** Public team projection, without the private member roster. */
export type TeamSummary = Pick<
  Team,
  'id' | 'name' | 'ownerAccountId' | 'parentTeamId' | 'visible' | 'description'
> & {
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
        'id' | 'name' | 'ownerAccountId' | 'members' | 'incarnation' | 'parentTeamId' | 'visible'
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
} from '../application/organization-review-trial.in-port.ts'

/** Platform identities, resolved by the server. */
export type CanReadAccount = (principalId: string, accountId: string) => boolean

/** Pure relationship semantics; consumers retain source authorization and transactions. */

export { canReadPublicProfile } from '../domain/organization-account-access-account.policy.ts'

export { isAccountMember } from '../domain/organization-membership.model.ts'

export { mayManageOwners, type OwnershipFacts } from '../domain/organization-ownership.model.ts'

export { directoryOwners } from '../domain/organization-account-directory-owners.model.ts'
export { governedAccountKind } from '../domain/organization-account-governance-namespace.model.ts'
export { trialRecipient } from '../domain/organization-account-verification.model.ts'
export { isTrialParticipant } from '../domain/organization-account-verification.model.ts'

export {
  repositoryTeamIncarnations,
  type RepositoryAccessFacts,
} from '../domain/organization-structure-team-eligibility.policy.ts'

export { decideUsername } from '../domain/organization-username.model.ts'

export { usernameBindings } from '../application/organization-username-store.out-port.ts'

export { permitsOwnerAction } from '../domain/organization-ownership.model.ts'

export type { OwnershipSnapshot } from '../domain/organization-ownership.model.ts'

export type { UsernameStore } from '../application/organization-username-store.out-port.ts'

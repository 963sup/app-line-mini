import type { RepositoryLink } from '../domain/structure/repository-links.ts'
import type { Account } from '../domain/account/governed-account.ts'
import type { GovernanceState } from '../domain/account/governance-state.ts'
import type { Team } from '../domain/account/team.ts'
import type { Organization } from '../domain/account/organization.ts'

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
} from './account-selection.ts'
export {
  ownershipTarget,
  teamId,
  versionedAccountTarget,
  versionedUser,
} from './ownership-input.ts'

export type {
  TrialCase,
  TrialIntent,
  TrialParticipants,
} from '../application/ports/in/enterprise/review-trial.ts'

/** Platform identities, resolved by the server. */
export type CanReadAccount = (principalId: string, accountId: string) => boolean

/** Pure relationship semantics; consumers retain source authorization and transactions. */
export { canEnterAccount, canEnterTeam } from '../domain/membership/access-directory.ts'
export { canReadAccount, canReadPublicProfile } from '../domain/account/access-account.ts'
export { evaluateResourceOwnerAccess } from '../domain/ownership/access-owner.ts'
export {
  effectiveMembership,
  enterpriseMembershipTeams,
  isAccountMember,
  updateTeamMembership,
  type TeamMembership,
} from '../domain/membership/membership.ts'
export { initialGovernance, type GovernanceState } from '../domain/account/governance-state.ts'
export {
  preservesOwner,
  mayManageOwners,
  changeOwnership,
  type OwnershipFacts,
  type OwnershipAction,
} from '../domain/ownership/ownership.ts'
export { type Team } from '../domain/account/team.ts'
export {
  changeEnterpriseAffiliation,
  type AffiliationChange,
  type EnterpriseAffiliation,
} from '../domain/structure/affiliation.ts'
export { permitsTeamParent, reparentTeam } from '../domain/structure/hierarchy.ts'
export { directoryOwners } from '../domain/account/directory-owners.ts'
export { governedAccountKind } from '../domain/account/governance-namespace.ts'
export { trialRecipient } from '../domain/account/verification.ts'
export { isTrialParticipant } from '../domain/account/verification.ts'

export {
  repositoryTeamIncarnations,
  type RepositoryAccessFacts,
} from '../domain/structure/team-eligibility.ts'

export { decideUsername } from '../domain/username/username.ts'

export { usernameBindings } from '../application/ports/out/username/username-store.ts'

export { permitsOwnerAction } from '../domain/ownership/ownership.ts'

export type { OwnershipSnapshot } from '../domain/ownership/ownership.ts'

export type { UsernameStore } from '../application/ports/out/username/username-store.ts'

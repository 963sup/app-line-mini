import type { RepositoryLink } from '../domain/relationship/repository-links.ts'
import type { Account } from '../domain/ownership/governed-account.ts'
import type { GovernanceState } from '../domain/relationship/ownership.ts'
import type { Team } from '../domain/relationship/team.ts'
import type { Organization } from '../domain/organization/organization.ts'
import type { ProfileStatus } from '../domain/profile/status.ts'
import type { InferOutput } from 'valibot'
import type { searchHit } from './resource-hit.ts'

export type AccountDirectoryEntry = {
  id: string
  name: string
  kind: Account['kind']
  enterpriseId?: string
  /** Current organization-derived qualification on an already visible enterprise. */
  hasOrganizationMembership?: boolean
  viaEnterpriseTeam?: boolean
  canCreateEnterprise?: boolean
}

export interface LineIdentity {
  firebaseSessionPrincipal: (request: Request) => Promise<string | undefined>
  uidForRegisteredLineUser: (channelId: string, subject: string) => Promise<string | undefined>
  tokenForRegisteredLineUser: (channelId: string, subject: string) => Promise<string | undefined>
  verifiedFirebaseUid: (idToken: string) => Promise<string | undefined>
  registerVerifiedLineIdentity: (
    channelId: string,
    subject: string,
    displayName?: string,
    referredBy?: string,
  ) => Promise<string>
}

/** Public team projection, without the private member roster. */
export type TeamSummary = Pick<
  Team,
  'id' | 'name' | 'ownerAccountId' | 'parentTeamId' | 'visible' | 'description'
> & { maintainerVersion?: number }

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

export type PublicProfileSummary = {
  organizations?: Array<string>
  id: string
  displayName: string
  bio?: string
  company?: string
  location?: string
  avatarUrl?: string
  status?: ProfileStatus
}

export type { InterfaceLocale } from '../domain/profile/interface-locale.ts'

export type {
  TrialCase,
  TrialIntent,
  TrialParticipants,
} from '../application/ports/in/enterprise/review-trial.ts'
export { matchesBindingScope, type GroupBinding } from '../domain/ownership/resource-group.ts'
export { isLineCapabilityActiveAt as activeLineCapability } from '../domain/ownership/active-line-capability.ts'

export type SearchHit = InferOutput<typeof searchHit>

export const searchKinds = ['account', 'organization', 'repository', 'project'] as const
export const searchTermLimit = 128
export function isSearchKind(value: unknown): value is SearchHit['kind'] {
  return searchKinds.some((kind) => kind === value)
}

export type { GlobalResource, ResourcePageInput } from './all-resources.ts'

/** Platform identities, resolved by the server. */
export type CanReadAccount = (principalId: string, accountId: string) => boolean

export interface MiniAppAccount {
  id: string
  displayName: string
  pictureUrl?: string
}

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
export { trialRecipient } from '../domain/enterprise/verification.ts'
export { isTrialParticipant } from '../domain/enterprise/verification.ts'

export type {
  RegistrationInput,
  RegistrationResult,
} from '../application/ports/in/identity/register-line-chat.ts'

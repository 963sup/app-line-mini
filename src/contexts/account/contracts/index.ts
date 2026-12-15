import type { GlobalResource } from './all-resources.ts'
import type { Account } from '../domain/ownership/governed-account.ts'
import type { GovernanceState } from '../domain/ownership/ownership.ts'
import type { Organization } from '../domain/organization/organization.ts'
import type { Team } from '../domain/team/team.ts'
import type { ProfileStatus } from '../domain/profile/status.ts'
import type { InferOutput } from 'valibot'
import type { searchHit } from './resource-hit.ts'

export type { RepositoryBasePermission } from '../domain/organization/organization.ts'
export type AccountDirectoryEntry = {
  id: string
  name: string
  kind: Account['kind']
  enterpriseId?: string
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
export type TeamSummary = Pick<Team, 'id' | 'name' | 'ownerAccountId' | 'parentTeamId'>

/** Public governance facts for source authorization; never the writable aggregate. */
export type AccountOwnershipFacts = Pick<GovernanceState, 'version' | 'members' | 'directOwners'> &
  Pick<
    Organization,
    'enterpriseId' | 'enterpriseAffiliationVersion' | 'repositoryBasePermission'
  > & {
    teams?: Array<
      Pick<Team, 'id' | 'name' | 'ownerAccountId' | 'members' | 'incarnation' | 'parentTeamId'>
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
} from '../application/commands/enterprise/review-trial.ts'
export { matchesBindingScope, type GroupBinding } from '../domain/group-binding/group-binding.ts'
export { activeLineCapability } from '../domain/group-binding/active-line-capability.ts'

export type SearchHit = InferOutput<typeof searchHit>

export const searchKinds = ['account', 'organization', 'repository', 'project'] as const
export const searchTermLimit = 128
export function isSearchKind(value: unknown): value is SearchHit['kind'] {
  return searchKinds.some((kind) => kind === value)
}

export type { GlobalResource, ResourcePageInput } from './all-resources.ts'

export type DirectoryScan = {
  position: { owner: string; repository?: string; after?: string }
  remaining: number
  size: number
  items: Array<GlobalResource>
}

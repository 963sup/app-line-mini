export type RepositoryBasePermission = 'none' | 'read' | 'triage' | 'write' | 'maintain' | 'admin'
export type AccountDirectoryEntry = {
  id: string
  name: string
  kind: 'User' | 'Enterprise' | 'Organization'
  enterpriseId?: string
  canCreateEnterprise?: boolean
}

export interface LineIdentity {
  firebaseSessionPrincipal(request: Request): Promise<string | undefined>
  uidForRegisteredLineUser(channelId: string, subject: string): Promise<string | undefined>
  tokenForRegisteredLineUser(channelId: string, subject: string): Promise<string | undefined>
  verifiedFirebaseUid(idToken: string): Promise<string | undefined>
  registerVerifiedLineIdentity(
    channelId: string,
    subject: string,
    displayName?: string,
    referredBy?: string,
  ): Promise<string>
}

export type TeamSummary = {
  id: string
  name: string
  ownerAccountId: string
  parentTeamId?: string
}

export type AccountOwnershipFacts = {
  /** Current affiliation and its independent generation, when applicable. */
  enterpriseId?: string | null
  enterpriseAffiliationVersion?: number
  version: number
  members: string[]
  directOwners: string[]
  repositoryBasePermission?: RepositoryBasePermission
  teams?: (Pick<TeamSummary, 'id' | 'name' | 'ownerAccountId'> & {
    members: string[]
    incarnation?: string
  })[]
}

export {
  isAccountId,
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

import type { ProfileStatus } from '../domain/profile/status.ts'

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

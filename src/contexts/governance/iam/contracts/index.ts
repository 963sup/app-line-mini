import {
  isAccountMember,
  mayManageOwners,
  repositoryTeamIncarnations,
} from '../../organization/contracts/index.ts'
import type { RepositoryAccessFacts } from '../../organization/contracts/index.ts'
import { resolveRepositoryRole as resolveRole } from '../domain/authorization/permission.ts'

import type { ProfileStatus } from '../domain/profile/status.ts'
import type { InferOutput } from 'valibot'
import type { searchHit } from './resource-hit.ts'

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
export { matchesBindingScope, type GroupBinding } from '../domain/group-binding/resource-group.ts'
export { isLineCapabilityActiveAt as activeLineCapability } from '../domain/group-binding/active-line-capability.ts'

export type SearchHit = InferOutput<typeof searchHit>

export const searchKinds = ['account', 'organization', 'repository', 'project'] as const
export const searchTermLimit = 128
export function isSearchKind(value: unknown): value is SearchHit['kind'] {
  return searchKinds.some((kind) => kind === value)
}

export type { GlobalResource, ResourcePageInput } from './all-resources.ts'

export interface MiniAppAccount {
  id: string
  displayName: string
  pictureUrl?: string
}
export type { RepositoryGrants } from '../domain/authorization/permission.ts'
export const resolveRepositoryRole = (resolveRole<RepositoryAccessFacts>).bind(null, {
  repositoryTeamIncarnations,
  isAccountMember,
  mayManageOwners,
})
export {
  isRepositoryRole,
  repositoryRoles,
  type RepositoryRole,
  type RepositoryBasePermission,
} from '../domain/authorization/role.ts'
export {
  invitationState,
  hasInvitationAuthority,
  newInvitation,
  type AccessInvitation,
  type InvitationTarget,
} from '../domain/invitation/invitation.ts'

export type {
  RegistrationInput,
  RegistrationResult,
} from '../application/ports/in/identity/register-line-chat.ts'

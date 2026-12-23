import {
  isAccountMember,
  mayManageOwners,
  repositoryTeamIncarnations,
} from './organization-public.api.ts'

import type { RepositoryAccessFacts } from './organization-public.api.ts'

import { resolveRepositoryRole as resolveRole } from '../domain/iam-authorization-permission.policy.ts'

import type { InferOutput } from 'valibot'

import type { searchHit } from './iam-resource-hit.schema.ts'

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

export type SearchHit = InferOutput<typeof searchHit>

export const searchKinds = ['account', 'organization', 'repository', 'project'] as const

export const searchTermLimit = 128

export function isSearchKind(value: unknown): value is SearchHit['kind'] {
  return searchKinds.some((kind) => kind === value)
}

export type { GlobalResource, ResourcePageInput } from './iam-all-resources.schema.ts'

export interface MiniAppAccount {
  id: string
  displayName: string
  pictureUrl?: string
}

export type { RepositoryGrants } from '../domain/iam-authorization-permission.policy.ts'

export const resolveRepositoryRole = (resolveRole<RepositoryAccessFacts>).bind(null, {
  repositoryTeamIncarnations,
  isAccountMember,
  mayManageOwners,
})

export {
  isRepositoryRole,
  repositoryRoles,
  type RepositoryRole,
} from '../domain/iam-authorization-role.vo.ts'
export { newInvitation, type AccessInvitation } from '../domain/iam-invitation.aggregate.ts'
export type {
  RegistrationInput,
  RegistrationResult,
} from '../ports/inbound/iam-register-line-chat.in-port.ts'
export { membershipSchemas, publicUserIdentity } from './organization-public.api.ts'

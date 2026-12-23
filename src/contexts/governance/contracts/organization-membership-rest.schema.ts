import { accountProfilePaths } from '../domain/organization-username-address.vo.ts'
import * as v from 'valibot'
import { governanceScope } from './organization-ownership-input.schema.ts'

export function membershipSchemas() {
  const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(100), v.regex(/^[^/\\]+$/))
  const membershipPath = { org: name, username: name }
  const teamMembershipPath = { ...membershipPath, team_slug: name }
  const membershipAddress = {
    ...membershipPath,
    expectedVersion: governanceScope.expectedVersion,
  }
  const teamAddress = { ...membershipAddress, team_slug: name }
  const failure = v.object({
    status: v.picklist([
      'invalid',
      'unauthenticated',
      'forbidden',
      'conflict',
      'last-owner',
      'not-found',
    ]),
    message: v.string(),
  })
  const membershipRemoved = v.union([v.object({ status: v.literal('ok') }), failure])
  const active = {
    status: v.literal('ok'),
    state: v.literal('active'),
    url: v.string(),
    version: v.number(),
  }
  const activeTeamMembership = v.union([
    v.object({ ...active, role: v.picklist(['member', 'maintainer']) }),
    failure,
  ])
  const identity = {
    login: name,
    id: v.pipe(
      v.string(),
      v.nonEmpty(),
      v.maxLength(128),
      v.check((value) => value.trim().length > 0),
    ),
    node_id: v.string(),
    url: v.string(),
    repos_url: v.string(),
    avatar_url: v.string(),
    events_url: v.string(),
  }
  const accountProfileFields = {
    gravatar_id: v.nullable(v.string()),
    site_admin: v.boolean(),
    followers_url: v.string(),
    following_url: v.string(),
    gists_url: v.string(),
    starred_url: v.string(),
    subscriptions_url: v.string(),
    organizations_url: v.string(),
    received_events_url: v.string(),
    html_url: v.string(),
  }
  const publicUser = v.object({
    ...identity,
    ...accountProfileFields,
    type: v.literal('User'),
  })
  const organizationSummary = v.object({
    ...identity,
    hooks_url: v.string(),
    issues_url: v.string(),
    members_url: v.string(),
    public_members_url: v.string(),
    description: v.nullable(v.string()),
  })
  const organizationOwner = v.object({
    ...organizationSummary.entries,
    ...accountProfileFields,
    type: v.literal('Organization'),
  })
  const activeOrganizationMembership = v.union([
    v.object({
      ...active,
      role: v.picklist(['member', 'admin']),
      organization_url: v.string(),
      organization: organizationSummary,
      user: publicUser,
    }),
    failure,
  ])

  return {
    membershipPath,
    teamMembershipPath,
    membershipAddress,
    teamAddress,
    membershipRemoved,
    activeTeamMembership,
    publicUser,
    organizationSummary,
    organizationOwner,
    activeOrganizationMembership,
  }
}
function accountProfileIdentity(request: Request, login: string) {
  return {
    ...accountProfilePaths(login, new URL(request.url).origin),
    gravatar_id: null,
    site_admin: false,
  }
}

export function publicUserIdentity(request: Request, username: string, id: string) {
  const profile = accountProfileIdentity(request, username)
  return {
    ...profile,
    login: username,
    avatar_url: new URL('/account-avatar.svg', request.url).href,
    events_url: profile.url + '/events{/privacy}',
    id,
    node_id: 'User:' + id,
    repos_url: profile.url + '/repos',
    type: 'User' as const,
  }
}

export function organizationIdentity(request: Request, org: string, accountId: string) {
  const avatar_url = new URL('/account-avatar.svg', request.url).href
  const organization_url = new URL('/api/orgs/' + encodeURIComponent(org), request.url).href
  return {
    login: org,
    avatar_url,
    description: null,
    events_url: organization_url + '/events',
    hooks_url: organization_url + '/hooks',
    issues_url: organization_url + '/issues',
    members_url: organization_url + '/members{/member}',
    public_members_url: organization_url + '/public_members{/member}',
    url: organization_url,
    id: accountId,
    node_id: 'Organization:' + accountId,
    repos_url: organization_url + '/repos',
  }
}

/** Preserve organization management paths in the shared repository owner projection. */
export function organizationOwnerIdentity(request: Request, ownerId: string, login: string) {
  return {
    ...accountProfileIdentity(request, login),
    ...organizationIdentity(request, login, ownerId),
    type: 'Organization' as const,
  }
}

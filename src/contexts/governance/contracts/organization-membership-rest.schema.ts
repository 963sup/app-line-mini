import * as v from 'valibot'
import { governanceScope } from './organization-ownership-input.schema.ts'

const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(100), v.regex(/^[^/\\]+$/))
export const membershipPath = { org: name, username: name }
export const teamMembershipPath = { ...membershipPath, team_slug: name }
export const membershipAddress = {
  ...membershipPath,
  expectedVersion: governanceScope.expectedVersion,
}
export const teamAddress = { ...membershipAddress, team_slug: name }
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
export const membershipRemoved = v.union([v.object({ status: v.literal('ok') }), failure])
const active = {
  status: v.literal('ok'),
  state: v.literal('active'),
  url: v.string(),
  version: v.number(),
}
export const activeTeamMembership = v.union([
  v.object({ ...active, role: v.picklist(['member', 'maintainer']) }),
  failure,
])
const identity = {
  login: name,
  id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  node_id: v.string(),
  url: v.string(),
  repos_url: v.string(),
  avatar_url: v.string(),
  events_url: v.string(),
}
export const publicUser = v.object({
  ...identity,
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
  type: v.literal('User'),
})
export const organizationSummary = v.object({
  ...identity,
  hooks_url: v.string(),
  issues_url: v.string(),
  members_url: v.string(),
  public_members_url: v.string(),
  description: v.nullable(v.string()),
})
export const activeOrganizationMembership = v.union([
  v.object({
    ...active,
    role: v.picklist(['member', 'admin']),
    organization_url: v.string(),
    organization: organizationSummary,
    user: publicUser,
  }),
  failure,
])

export function publicUserIdentity(request: Request, username: string, id: string) {
  const avatar_url = new URL('/account-avatar.svg', request.url).href
  const html_url = new URL('/' + encodeURIComponent(username), request.url).href
  const url = new URL('/api/users/' + encodeURIComponent(username), request.url).href
  return {
    login: username,
    avatar_url,
    gravatar_id: null,
    site_admin: false,
    events_url: url + '/events{/privacy}',
    followers_url: url + '/followers',
    following_url: url + '/following{/other_user}',
    gists_url: url + '/gists{/gist_id}',
    starred_url: url + '/starred{/owner}{/repo}',
    subscriptions_url: url + '/subscriptions',
    organizations_url: url + '/orgs',
    received_events_url: url + '/received_events',
    id: id,
    node_id: 'User:' + id,
    url,
    html_url,
    repos_url: url + '/repos',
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

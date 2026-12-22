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
}
export const activeOrganizationMembership = v.union([
  v.object({
    ...active,
    role: v.picklist(['member', 'admin']),
    organization_url: v.string(),
    organization: v.object(identity),
    user: v.object({ ...identity, html_url: v.string(), type: v.literal('User') }),
  }),
  failure,
])

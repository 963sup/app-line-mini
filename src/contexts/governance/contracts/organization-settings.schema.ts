import * as v from 'valibot'
import {
  membershipPath,
  organizationSummary,
  teamMembershipPath,
} from './organization-membership-rest.schema.ts'
import { governanceScope } from './organization-ownership-input.schema.ts'

export const notificationSetting = v.picklist(['notifications_enabled', 'notifications_disabled'])
export const orgPath = { org: membershipPath.org }
export const settingsTeamPath = { ...orgPath, team_slug: teamMembershipPath.team_slug }
export const renameFields = {
  name: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(120)),
  expectedVersion: governanceScope.expectedVersion,
}
const failure = v.object({
  status: v.picklist([
    'invalid',
    'unauthenticated',
    'forbidden',
    'conflict',
    'not-found',
    'last-owner',
  ]),
  message: v.string(),
})
const identity = {
  status: v.literal('ok'),
  id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  node_id: v.string(),
  url: v.string(),
  html_url: v.string(),
  name: v.nullable(v.string()),
  repos_url: v.string(),
}
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const timestamp = v.pipe(v.string(), v.isoTimestamp())
const publication = {
  public_repos: count,
  public_gists: count,
  followers: count,
  following: count,
  created_at: timestamp,
  updated_at: timestamp,
  archived_at: v.nullable(timestamp),
  has_organization_projects: v.boolean(),
  has_repository_projects: v.boolean(),
}
export const organizationSettings = v.union([
  v.object({
    ...identity,
    ...organizationSummary.entries,
    version: v.number(),
    ...publication,
    default_repository_permission: v.picklist([
      'none',
      'read',
      'triage',
      'write',
      'maintain',
      'admin',
    ]),
    members_url: v.string(),
    type: v.literal('Organization'),
  }),
  failure,
])
export const teamSettings = v.union([
  v.object({
    ...identity,
    name: v.string(),
    organization: v.object({
      ...organizationSummary.entries,
      html_url: v.string(),
      type: v.literal('Organization'),
      ...publication,
      default_repository_permission: v.picklist([
        'none',
        'read',
        'triage',
        'write',
        'maintain',
        'admin',
      ]),
    }),
    created_at: v.pipe(v.string(), v.isoTimestamp()),
    updated_at: v.pipe(v.string(), v.isoTimestamp()),
    repos_count: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    members_count: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    type: v.literal('organization'),
    permission: v.picklist(['pull', 'push', 'admin']),
    privacy: v.picklist(['secret', 'closed']),
    repositories_url: v.string(),
    notification_setting: notificationSetting,
    slug: v.string(),
    description: v.nullable(v.string()),
    members_url: v.string(),
  }),
  failure,
])

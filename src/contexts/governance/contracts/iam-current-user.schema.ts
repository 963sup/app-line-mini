import * as v from 'valibot'
import { membershipSchemas } from './iam-public.api.ts'

const { publicUser } = membershipSchemas()

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

export const currentUser = v.object({
  status: v.literal('ok'),
  ...publicUser.entries,
  followers: count,
  following: count,
  public_repos: count,
  disk_usage: count,
  two_factor_authentication: v.boolean(),
  public_gists: count,
  private_gists: count,
  owned_private_repos: count,
  collaborators: count,
  total_private_repos: count,
  updated_at: v.pipe(v.string(), v.isoTimestamp()),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
  login: v.string(),
  login_assigned: v.boolean(),
  name: v.string(),
  email: v.nullable(v.string()),
  blog: v.nullable(v.string()),
  twitter_username: v.nullable(v.string()),
  hireable: v.nullable(v.boolean()),
  bio: v.nullable(v.string()),
  company: v.nullable(v.string()),
  location: v.nullable(v.string()),
  avatar_url: v.string(),
  type: v.literal('User'),
})

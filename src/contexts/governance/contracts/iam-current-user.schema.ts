import * as v from 'valibot'
import { publicUser } from './iam-public.api.ts'

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

export const currentUser = v.object({
  status: v.literal('ok'),
  ...publicUser.entries,
  followers: count,
  following: count,
  public_repos: count,
  public_gists: count,
  private_gists: count,
  owned_private_repos: count,
  collaborators: count,
  total_private_repos: count,
  updated_at: v.pipe(v.string(), v.isoTimestamp()),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
  events_url: v.nullable(v.string()),
  followers_url: v.nullable(v.string()),
  following_url: v.nullable(v.string()),
  gists_url: v.nullable(v.string()),
  starred_url: v.nullable(v.string()),
  subscriptions_url: v.nullable(v.string()),
  organizations_url: v.nullable(v.string()),
  received_events_url: v.nullable(v.string()),
  html_url: v.nullable(v.string()),
  login: v.nullable(v.string()),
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

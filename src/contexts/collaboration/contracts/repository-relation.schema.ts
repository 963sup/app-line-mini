import * as v from 'valibot'
import { publicUser } from './repository-projection.schema.ts'

export { publicationIdentity } from '../domain/repository-publication-identity.vo.ts'
export { retainedCommit } from '../domain/repository-relation.vo.ts'
export const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4096))
export const identifier = v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500))
export const requestId = v.pipe(v.string(), v.uuid())
export const web = v.pipe(
  text,
  v.url(),
  v.check((s) => {
    const url = new URL(s)
    return url.protocol === 'https:' && !url.username && !url.password
  }),
)
export const description = v.optional(v.nullable(text), null)
export const flag = v.optional(v.picklist(['true', 'false']), 'false')
export const date = v.optional(v.pipe(v.string(), v.isoTimestamp()))
const base = { id: identifier, created_at: v.string() }
export const activity = v.object({
  ...base,
  type: text,
  issue_number: v.optional(v.number()),
  sha: v.optional(text),
})
const subscriptionFields = {
  status: v.literal('ok'),
  ignored: v.pipe(v.boolean(), v.value(false)),
  reason: v.nullable(v.string()),
  url: v.pipe(text, v.url()),
  repository_url: v.pipe(text, v.url()),
}
export const subscription = v.object({
  ...subscriptionFields,
  subscribed: v.pipe(v.boolean(), v.value(true)),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
})
export const inactiveSubscription = v.object({
  ...subscriptionFields,
  subscribed: v.pipe(v.boolean(), v.value(false)),
})
const publication = { ...base, node_id: text, updated_at: text }
export const comment = v.object({ ...publication, body: text, commit_id: text })
export const check = v.object({
  ...publication,
  url: text,
  avatar_url: v.nullable(v.string()),
  creator: v.nullable(publicUser),
  sha: text,
  state: v.picklist(['error', 'failure', 'pending', 'success']),
  context: text,
  description: v.nullable(text),
  target_url: v.nullable(web),
})
export const deployment = v.object({
  ...publication,
  repository_url: text,
  ref: text,
  sha: text,
  task: text,
  environment: text,
  description: v.nullable(text),
})
export const hook = v.object({
  ...base,
  updated_at: text,
  name: v.literal('web'),
  active: v.literal(false),
  config: v.object({ url: web, content_type: v.literal('json') }),
  events: v.array(text),
})
export const release = v.object({
  ...base,
  node_id: text,
  tag_name: text,
  target_commitish: text,
  name: text,
  body: v.string(),
  prerelease: v.boolean(),
  draft: v.literal(false),
  zipball_url: text,
  published_at: text,
})

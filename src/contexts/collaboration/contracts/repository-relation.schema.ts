import { publicResourceId } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { issueResource } from './repository-issue.schema.ts'
import { publicUser } from './repository-projection-fields.schema.ts'

export { publicationIdentity } from '../domain/repository-publication-identity.vo.ts'
export { retainedCommit } from '../domain/repository-relation.vo.ts'
export const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4096))
export const identifier = publicResourceId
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
const eventRepo = v.object({ id: identifier, name: text, url: text })
const eventBase = { ...base, actor: publicUser, repo: eventRepo, public: v.boolean() }
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const ref = v.object({ ref: text, sha: text, repo: eventRepo })
export const activity = v.variant('type', [
  v.object({
    ...eventBase,
    type: v.literal('PushEvent'),
    sha: text,
    payload: v.object({
      repository_id: identifier,
      push_id: identifier,
      ref: text,
      head: text,
      before: v.string(),
    }),
  }),
  v.object({
    ...eventBase,
    type: v.literal('PullRequestEvent'),
    issue_number: number,
    payload: v.object({
      action: v.literal('opened'),
      number,
      pull_request: v.object({ id: identifier, number, url: text, head: ref, base: ref }),
    }),
  }),
  v.object({
    ...eventBase,
    type: v.literal('IssuesEvent'),
    issue_number: number,
    payload: v.object({ action: v.literal('opened'), issue: issueResource }),
  }),
])
const subscriptionFields = {
  status: v.literal('ok'),
  reason: v.nullable(v.string()),
  url: v.pipe(text, v.url()),
  repository_url: v.pipe(text, v.url()),
}
export const subscription = v.object({
  ...subscriptionFields,
  ignored: v.pipe(v.boolean(), v.value(false)),
  subscribed: v.pipe(v.boolean(), v.value(true)),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
})
export const inactiveSubscription = v.object({
  ...subscriptionFields,
  ignored: v.boolean(),
  subscribed: v.pipe(v.boolean(), v.value(false)),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
})
const publication = { ...base, node_id: text, updated_at: text }
export const lineNumber = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
export const comment = v.object({
  ...publication,
  body: text,
  commit_id: text,
  url: text,
  html_url: text,
  user: v.nullable(publicUser),
  position: v.nullable(lineNumber),
  line: v.nullable(lineNumber),
  path: v.nullable(text),
  author_association: v.picklist(['OWNER', 'COLLABORATOR', 'NONE']),
})
export const deploymentPayload = v.pipe(v.string(), v.maxLength(4096))
export const issueEvent = v.object({
  ...base,
  type: text,
  issue_number: v.optional(number),
  sha: v.optional(text),
  node_id: text,
  url: text,
  actor: v.nullable(publicUser),
  event: text,
  commit_id: v.null(),
  commit_url: v.null(),
})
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
  creator: v.nullable(publicUser),
  payload: deploymentPayload,
  statuses_url: text,
  url: text,
  transient_environment: v.boolean(),
  production_environment: v.boolean(),
  ref: text,
  sha: text,
  task: text,
  environment: text,
  description: v.nullable(text),
})
export const hook = v.object({
  ...base,
  updated_at: text,
  url: text,
  type: v.literal('Repository'),
  test_url: text,
  ping_url: text,
  last_response: v.object({ code: v.null(), status: v.null(), message: v.null() }),
  name: v.literal('web'),
  active: v.literal(false),
  config: v.object({ url: web, content_type: v.literal('json') }),
  events: v.array(text),
})
export const release = v.object({
  url: text,
  html_url: text,
  author: publicUser,
  assets_url: text,
  upload_url: text,
  tarball_url: text,
  assets: v.strictTuple([]),
  ...base,
  node_id: text,
  tag_name: text,
  make_latest: v.optional(v.picklist(['true', 'false', 'legacy'])),
  discussion_category_name: v.optional(text),
  discussion_url: v.optional(text),
  target_commitish: text,
  name: text,
  body: v.string(),
  prerelease: v.boolean(),
  draft: v.literal(false),
  zipball_url: text,
  published_at: text,
})

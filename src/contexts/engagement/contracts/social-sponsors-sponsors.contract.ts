import * as v from 'valibot'
import { inputs, schema } from './social-sponsors-input.schema.ts'

const account = v.object({
  id: v.string(),
  name: v.string(),
  kind: v.picklist(['User', 'Organization']),
  profile: v.optional(v.object({ url: v.string(), description: v.string() })),
})
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'not-found', 'conflict']),
  message: v.optional(v.string()),
})
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    owned: v.array(account),
    published: v.array(account),
    saved: v.array(account),
  }),
  failure,
])
const changeOutput = v.union([v.object({ status: v.literal('ok') }), failure])
const bookmarkListOutput = v.union([
  v.object({ status: v.literal('ok'), bookmarks: v.array(account) }),
  failure,
])
const actions = {
  list: { operationId: 'account.sponsorPage.list', input: inputs.list, output: listOutput },
  listBookmarks: {
    operationId: 'account.sponsorBookmark.list',
    input: inputs.listBookmarks,
    output: bookmarkListOutput,
  },
  publish: {
    operationId: 'account.sponsorPage.publish',
    input: inputs.publish,
    output: changeOutput,
  },
  unpublish: {
    operationId: 'account.sponsorPage.unpublish',
    input: inputs.unpublish,
    output: changeOutput,
  },
  bookmark: {
    operationId: 'account.sponsorBookmark.add',
    input: inputs.bookmark,
    output: changeOutput,
  },
  removeBookmark: {
    operationId: 'account.sponsorBookmark.remove',
    input: inputs.removeBookmark,
    output: changeOutput,
  },
} as const

export const sponsorsContract = {
  authentication: 'required',
  actions,
  input: schema,
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const

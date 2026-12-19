import * as v from 'valibot'
import {
  conversationScope,
  digestNotice,
  digestRevision,
} from '../../../../../communication/channel/contracts/index.ts'

const scope = {
  ...conversationScope,
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
}
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'not-found', 'conflict', 'invalid']),
})
const readOutput = v.union([
  v.object({ status: v.literal('ok'), ...digestRevision, nextAt: v.nullable(v.number()) }),
  failure,
])
const actions = {
  read: {
    operationId: 'conversation.digestSubscription.read',
    input: v.object({ ...scope, action: v.literal('read') }),
    output: readOutput,
  },
  subscribe: {
    operationId: 'conversation.digestSubscription.subscribe',
    input: v.object({
      ...scope,
      ...digestRevision,
      action: v.literal('subscribe'),
      recipient: conversationScope.destination,
      notice: digestNotice,
    }),
    output: v.union([
      v.object({
        status: v.literal('ok'),
        state: v.literal('subscribed'),
        policyId: digestRevision.policyId,
      }),
      failure,
    ]),
  },
  cancel: {
    operationId: 'conversation.digestSubscription.cancel',
    input: v.object({ ...scope, ...digestRevision, action: v.literal('cancel') }),
    output: v.union([
      v.object({
        status: v.literal('ok'),
        state: v.literal('cancelled'),
        policyId: digestRevision.policyId,
      }),
      failure,
    ]),
  },
} as const

export const digestSubscriptionContract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [actions.read.input, actions.subscribe.input, actions.cancel.input]),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const

export type DigestSubscriptionOperation = v.InferOutput<typeof digestSubscriptionContract.input>

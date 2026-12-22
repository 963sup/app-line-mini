import { resourceFieldSchema } from './organization-resource-fields.schema.ts'
import { governanceScope } from './organization-ownership-input.schema.ts'
import * as v from 'valibot'

const scope = {
  ...governanceScope,
  userId: resourceFieldSchema,
}
const output = v.union([
  v.object({ status: v.literal('ok'), version: v.number() }),
  v.object({
    status: v.picklist(['invalid', 'forbidden', 'conflict', 'last-owner', 'unauthenticated']),
  }),
])

const actions = {
  'membership-visibility': {
    operationId: 'iam.member.setVisibility',
    input: v.strictObject({
      ...scope,
      action: v.literal('membership-visibility'),
      visible: v.boolean(),
    }),
  },
  'add-member': {
    operationId: 'iam.member.add',
    input: v.strictObject({ ...scope, action: v.literal('add-member') }),
  },
  'remove-member': {
    operationId: 'iam.member.remove',
    input: v.strictObject({ ...scope, action: v.literal('remove-member') }),
  },
}

export const changeOwnerEligibilityContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/iam/memberships', status: 200 },
  actions,
  input: v.union([
    actions['membership-visibility'].input,
    actions['add-member'].input,
    actions['remove-member'].input,
  ]),
  output: output,
} as const

/** Versioned membership changes exclude the separate visibility action. */
export type EligibilityCommand = v.InferOutput<
  (typeof actions)['add-member' | 'remove-member']['input']
>

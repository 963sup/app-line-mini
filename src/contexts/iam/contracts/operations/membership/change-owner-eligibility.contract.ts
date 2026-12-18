import * as v from 'valibot'
import { parsedResourceInput, resourceFieldSchema } from '../../../../../core/resource/input.ts'
import { isOwnerAccountId } from '../../account-selection.ts'
import { parseChangeOwnerEligibilityInput } from './change-owner-eligibility.input.ts'

const scope = {
  accountId: v.custom<string>(isOwnerAccountId),
  expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  userId: resourceFieldSchema,
}
const revokeOwnerAlias = {
  targetOperationId: 'account.owner.remove',
  input: parsedResourceInput(
    { ...scope, action: v.literal('revoke-owner') },
    parseChangeOwnerEligibilityInput,
  ),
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
    input: v.object({ ...scope, action: v.literal('membership-visibility'), visible: v.boolean() }),
  },
  'add-member': {
    operationId: 'iam.member.add',
    input: parsedResourceInput(
      { ...scope, action: v.literal('add-member') },
      parseChangeOwnerEligibilityInput,
    ),
  },
  'remove-member': {
    operationId: 'iam.member.remove',
    input: parsedResourceInput(
      { ...scope, action: v.literal('remove-member') },
      parseChangeOwnerEligibilityInput,
    ),
  },
}

export const changeOwnerEligibilityContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/iam/change-owner-eligibility', status: 200 },
  actions,
  compatibilityAliases: { revokeOwner: revokeOwnerAlias },
  input: v.union([
    actions['membership-visibility'].input,
    actions['add-member'].input,
    actions['remove-member'].input,
    revokeOwnerAlias.input,
  ]),
  output: output,
} as const

import { resourceFieldSchema } from './iam-resource-fields.schema.ts'
import * as v from 'valibot'
import { failure } from './iam-profile-change.schema.ts'

export const deleteProfileContract = {
  operationId: 'account.profile.delete',
  input: v.strictObject({ confirm: v.literal(true), expectedSubject: resourceFieldSchema }),
  authentication: 'required',
  output: v.union([v.object({ status: v.literal('ok') }), v.omit(failure, ['message'])]),
} as const

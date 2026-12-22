import { resourceFieldSchema } from './iam-resource-fields.schema.ts'
import * as v from 'valibot'
import { changeOutput } from './iam-profile-change.schema.ts'

export const deleteProfileContract = {
  operationId: 'account.profile.delete',
  input: v.strictObject({ confirm: v.literal(true), expectedSubject: resourceFieldSchema }),
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/account/deletion', status: 200 },
  output: changeOutput,
} as const

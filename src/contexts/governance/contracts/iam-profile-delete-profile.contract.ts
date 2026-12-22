import * as v from 'valibot'
import { changeOutput } from './iam-profile-change.schema.ts'

export const deleteProfileContract = {
  operationId: 'account.profile.delete',
  input: v.pipe(
    v.strictObject({ confirm: v.literal(true) }),
    v.transform(() => ({ action: 'delete' as const })),
  ),
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/account/deletion', status: 200 },
  output: changeOutput,
} as const

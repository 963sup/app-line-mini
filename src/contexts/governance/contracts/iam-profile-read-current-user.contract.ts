import { currentUser } from './iam-current-user.schema.ts'
import * as v from 'valibot'

export const readCurrentUserContract = {
  operationId: 'iam.profile.readCurrent',
  authentication: 'required',
  http: { method: 'GET', path: '/api/user/', status: 200 },
  input: v.strictObject({}),
  output: v.union([
    currentUser,
    v.object({
      status: v.picklist(['unauthenticated', 'forbidden', 'not-found']),
      message: v.string(),
    }),
  ]),
} as const
export { publicUserIdentity } from './iam-public.api.ts'

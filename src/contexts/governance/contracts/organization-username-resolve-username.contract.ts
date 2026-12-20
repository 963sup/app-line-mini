import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const resolveUsernameContract = {
  operationId: 'account.username.resolve',
  authentication: 'required',
  input: v.object({ subject: resourceFieldSchema, username: v.string() }),
  output: v.union([
    v.object({
      status: v.picklist(['current', 'redirect']),
      username: v.string(),
      target: v.object({ kind: v.picklist(['User', 'Organization']), id: resourceFieldSchema }),
    }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated', 'not-found']) }),
  ]),
} as const

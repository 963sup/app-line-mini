import * as v from 'valibot'
import { changeOutput } from './iam-profile-change.schema.ts'
import { parseProfileStatus } from '../../engagement/contracts/social-public.api.ts'
import { resourceFieldSchema } from './iam-resource-fields.schema.ts'
import { tryResourceInput } from '../../../core/resource/resource-input.core.ts'

const parse = tryResourceInput(parseProfileStatus)
const actions = {
  'set-status': {
    operationId: 'account.profileStatus.set',
    input: v.strictObject({
      action: v.literal('set-status'),
      expectedSubject: resourceFieldSchema,
      message: v.string(),
      emoji: v.string(),
      busy: v.boolean(),
      organizationId: v.nullable(v.string()),
      expiration: v.string(),
    }),
  },
  'clear-status': {
    operationId: 'account.profileStatus.clear',
    input: v.strictObject({
      action: v.literal('clear-status'),
      expectedSubject: resourceFieldSchema,
    }),
  },
}
export const updateStatusContract = {
  actions,
  input: v.pipe(
    v.variant('action', [actions['set-status'].input, actions['clear-status'].input]),
    v.transform((value) => parse(value)),
    v.guard((value) => value !== undefined, '無效的個人狀態'),
  ),
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/account/status', status: 200 },
  output: changeOutput,
} as const

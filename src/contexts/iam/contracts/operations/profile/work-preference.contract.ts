import * as v from 'valibot'
import { resourceFieldSchema as subject } from '../../../../../core/resource/input.ts'

const version = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const target = v.strictObject({
  repositoryId: v.pipe(v.string(), v.uuid()),
  ownerGeneration: version,
})
const actions = {
  read: {
    operationId: 'account.workPreference.read',
    input: v.strictObject({ subject, action: v.literal('read') }),
  },
  set: {
    operationId: 'account.workPreference.set',
    input: v.strictObject({ subject, action: v.literal('set'), version, target }),
  },
  clear: {
    operationId: 'account.workPreference.clear',
    input: v.strictObject({ subject, action: v.literal('clear'), version }),
  },
}
export const contract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [actions.read.input, actions.set.input, actions.clear.input]),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      version,
      target: v.nullable(target),
      invalidated: v.boolean(),
    }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated', 'conflict']) }),
  ]),
} as const
export type WorkPreferenceInput = v.InferOutput<typeof contract.input>

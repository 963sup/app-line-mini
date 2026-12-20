import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { capability, groupId, resource } from './channel-group-binding-input.schema.ts'

const scope = { resource, expectedSubject: resourceFieldSchema }
const failure = v.object({
  status: v.picklist(['invalid', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})
const changeOutput = v.union([v.object({ status: v.literal('ok') }), failure])
const inspectOutput = v.union([
  v.object({
    status: v.literal('ok'),
    bindings: v.array(
      v.object({
        groupId,
        state: v.picklist(['active', 'disabled']),
        present: v.boolean(),
        capabilities: v.array(capability),
      }),
    ),
    available: v.array(capability),
  }),
  failure,
])

const actions = {
  bind: {
    operationId: 'interaction.groupBinding.bind',
    input: v.strictObject({ ...scope, action: v.literal('bind'), groupId }),
    output: changeOutput,
  },
  inspect: {
    operationId: 'interaction.groupBinding.inspect',
    input: v.strictObject({ ...scope, action: v.literal('inspect') }),
    output: inspectOutput,
  },
  remove: {
    operationId: 'interaction.groupBinding.remove',
    input: v.strictObject({ ...scope, action: v.literal('remove'), groupId }),
    output: changeOutput,
  },
  'set-state': {
    operationId: 'interaction.groupBinding.setState',
    input: v.strictObject({
      ...scope,
      action: v.literal('set-state'),
      groupId,
      enabled: v.boolean(),
    }),
    output: changeOutput,
  },
  'set-capability': {
    operationId: 'interaction.groupBinding.setCapability',
    input: v.strictObject({
      ...scope,
      action: v.literal('set-capability'),
      groupId,
      capability,
      enabled: v.boolean(),
    }),
    output: changeOutput,
  },
}

export const manageGroupBindingContract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions.bind.input,
    actions.inspect.input,
    actions.remove.input,
    actions['set-state'].input,
    actions['set-capability'].input,
  ]),
  outputFor(input: { action: string }) {
    return input.action === 'inspect' ? inspectOutput : changeOutput
  },
} as const

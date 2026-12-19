import * as v from 'valibot'
import { resourceFieldSchema } from '../../../../../core/resource/input.ts'
import { resourceKinds } from '../../../../../core/resource/scope.ts'
import { lineCapabilities } from '../../domain/group-binding/capabilities.ts'

import type { LineBindingInput } from '../../application/ports/in/group-binding/group-settings.ts'

export const groupId = v.pipe(v.string(), v.regex(/^C[0-9a-f]{32}$/i))
export const resource = v.object({ kind: v.picklist(resourceKinds), id: resourceFieldSchema })
export const capability = v.custom<keyof typeof lineCapabilities>(
  (value) => typeof value === 'string' && Object.hasOwn(lineCapabilities, value),
)

export const lineBindingInput = v.variant('action', [
  v.object({ action: v.literal('inspect'), resource }),
  v.object({ action: v.literal('bind'), resource, groupId }),
  v.object({ action: v.literal('remove'), resource, groupId }),
  v.object({ action: v.literal('set-state'), resource, groupId, enabled: v.boolean() }),
  v.object({
    action: v.literal('set-capability'),
    resource,
    groupId,
    capability,
    enabled: v.boolean(),
  }),
]) satisfies v.GenericSchema<unknown, LineBindingInput>

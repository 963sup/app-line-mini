import * as v from 'valibot'
import {
  isResourceField,
  missingResourceField,
} from '../../../core/resource/resource-input.core.ts'
import { resourceKinds } from '../../../core/resource/resource-scope.core.ts'
import { lineCapabilities } from '../domain/channel-group-binding-capabilities.vo.ts'

/** Shared structural check for binding targets and actors. */
export const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)

export const groupId = v.pipe(v.string(), v.regex(/^C[0-9a-f]{32}$/i))
export const resource = v.object({ kind: v.picklist(resourceKinds), id: resourceFieldSchema })
export const capability = v.custom<keyof typeof lineCapabilities>(
  (value) => typeof value === 'string' && Object.hasOwn(lineCapabilities, value),
)

export const groupWorkInput = v.object({
  action: v.literal('group-work'),
  resource,
  groupId,
  change: v.optional(
    v.object({
      step: v.picklist(['report', 'deliver', 'check', 'accept', 'return']),
      version: v.pipe(v.number(), v.integer(), v.minValue(0)),
      revision: resourceFieldSchema,
      note: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(1000)),
      percent: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100))),
    }),
  ),
})

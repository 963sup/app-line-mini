import { workingTimeSchema } from './workforce-working-time.schema.ts'
import * as v from 'valibot'
import {
  isResourceField,
  missingResourceField,
} from '../../../core/resource/resource-input.core.ts'
import { isOrganizationId } from '../../governance/contracts/organization-public.api.ts'
import { parseActivity } from './workforce-activity.schema.ts'
import type { ActivityInput } from './workforce-activity.schema.ts'

const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)

const scope = {
  ownerId: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  expectedSubject: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))),
}
const query = {
  member: v.optional(v.string()),
  from: v.optional(v.number()),
  until: v.optional(v.number()),
}
const location = v.object({
  latitude: v.number(),
  longitude: v.number(),
  accuracy: v.number(),
  capturedAt: v.number(),
})
function activityInput<TSchema extends v.GenericSchema<unknown, ActivityInput>>(schema: TSchema) {
  return v.pipe(
    schema,
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      try {
        return parseActivity(dataset.value, isOrganizationId)
      } catch {
        addIssue({ message: '無效的活動操作' })
        return NEVER
      }
    }),
  )
}
const failure = v.object({
  status: v.picklist([
    'forbidden',
    'conflict',
    'unauthenticated',
    'location-required',
    'outside-geofence',
    'location-inaccurate',
  ]),
})
const session = v.object({
  id: resourceFieldSchema,
  subject: resourceFieldSchema,
  checkedInAt: v.number(),
  checkedOutAt: v.optional(v.number()),
  checkInLocation: v.optional(v.nullable(location)),
  checkOutLocation: v.optional(v.nullable(location)),
})
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    archived: v.boolean(),
    ownerGeneration: v.number(),
    canManage: v.boolean(),
    current: v.union([v.nullable(session), v.undefined()]),
    activeElsewhere: v.boolean(),
    workingTime: v.optional(workingTimeSchema),
    sessions: v.array(session),
  }),
  failure,
])
const participationOutput = v.union([
  v.object({
    status: v.literal('ok'),
    participants: v.array(resourceFieldSchema),
    calendar: v.record(v.string(), v.number()),
  }),
  failure,
])
const changeOutput = v.union([v.object({ status: v.literal('ok') }), failure])

export const participationSchemas = {
  list: {
    input: activityInput(
      v.object({
        ...scope,
        ...query,
        sessionId: v.optional(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))),
        action: v.literal('list'),
      }),
    ),
    output: listOutput,
  },
  participation: {
    input: activityInput(v.object({ ...scope, ...query, action: v.literal('participation') })),
    output: participationOutput,
  },
  checkIn: {
    input: activityInput(
      v.object({
        ...scope,
        requestId: resourceFieldSchema,
        expectedOwnerGeneration: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
        notifySelf: v.optional(v.literal(true)),
        location: v.optional(v.nullable(location)),
        action: v.literal('check-in'),
        expectedMovementId: v.optional(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))),
      }),
    ),
    output: changeOutput,
  },
  checkOut: {
    input: activityInput(
      v.object({
        ...scope,
        requestId: resourceFieldSchema,
        expectedOwnerGeneration: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
        notifySelf: v.optional(v.literal(true)),
        sessionId: resourceFieldSchema,
        location: v.optional(v.nullable(location)),
        action: v.literal('check-out'),
        destination: v.optional(
          v.strictObject({
            ownerId: resourceFieldSchema,
            repositoryId: resourceFieldSchema,
            ownerGeneration: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
          }),
        ),
      }),
    ),
    output: changeOutput,
  },
}

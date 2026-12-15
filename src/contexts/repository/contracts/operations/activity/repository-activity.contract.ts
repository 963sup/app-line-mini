import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'
import { isOrganizationId } from '../../../../account/contracts/index.ts'
import { parseActivity } from '../../activity.ts'
import type { ActivityInput } from '../../activity.ts'

const scope = { ownerId: id, repositoryId: id }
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
  id,
  subject: id,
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
    sessions: v.array(session),
  }),
  failure,
])
const participationOutput = v.union([
  v.object({
    status: v.literal('ok'),
    participants: v.array(id),
    calendar: v.record(v.string(), v.number()),
  }),
  failure,
])
const changeOutput = v.union([v.object({ status: v.literal('ok') }), failure])

const actions = {
  list: {
    operationId: 'repository.activity.list',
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
    operationId: 'repository.activity.participation',
    input: activityInput(v.object({ ...scope, ...query, action: v.literal('participation') })),
    output: participationOutput,
  },
  checkIn: {
    operationId: 'repository.activity.checkIn',
    input: activityInput(
      v.object({
        ...scope,
        requestId: id,
        expectedOwnerGeneration: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
        location: v.optional(v.nullable(location)),
        action: v.literal('check-in'),
      }),
    ),
    output: changeOutput,
  },
  checkOut: {
    operationId: 'repository.activity.checkOut',
    input: activityInput(
      v.object({
        ...scope,
        requestId: id,
        expectedOwnerGeneration: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
        sessionId: id,
        location: v.optional(v.nullable(location)),
        action: v.literal('check-out'),
      }),
    ),
    output: changeOutput,
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions.list.input,
    actions.participation.input,
    actions.checkIn.input,
    actions.checkOut.input,
  ]),
  outputFor(input: ActivityInput) {
    if (input.action === 'list') return listOutput
    if (input.action === 'participation') return participationOutput
    return changeOutput
  },
} as const

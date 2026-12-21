import * as v from 'valibot'
import { workPeriodSchema, workingTimeSchema } from './workforce-working-time.schema.ts'

const identity = v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))
const scope = {
  organizationId: identity,
  expectedSubject: identity,
  member: identity,
  date: v.pipe(v.string(), v.isoDate()),
}
const version = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const verdict = v.picklist(['approved', 'rejected'])
const actions = {
  read: {
    operationId: 'workforce.time.read',
    input: v.strictObject({ ...scope, action: v.literal('read') }),
  },
  publish: {
    operationId: 'workforce.time.publish',
    input: v.strictObject({
      ...scope,
      action: v.literal('publish'),
      expectedVersion: v.nullable(identity),
      period: workPeriodSchema,
    }),
  },
  review: {
    operationId: 'workforce.time.review',
    input: v.strictObject({
      ...scope,
      action: v.literal('review'),
      key: version,
      decision: verdict,
    }),
  },
}
const input = v.variant('action', [actions.read.input, actions.publish.input, actions.review.input])
const output = v.union([
  v.object({
    status: v.picklist(['forbidden', 'conflict', 'invalid', 'unauthenticated', 'saved']),
  }),
  v.object({
    status: v.literal('ok'),
    period: v.nullable(workPeriodSchema),
    calendarVersion: v.nullable(version),
    summary: workingTimeSchema,
    review: v.nullable(
      v.object({ key: version, status: v.picklist(['pending', 'approved', 'rejected']) }),
    ),
  }),
])
export type OrganizationTimeInput = v.InferOutput<typeof input>
export const organizationTimeContract = {
  authentication: 'required',
  actions,
  input,
  output,
} as const

import { milestoneResource } from './repository-issue.schema.ts'
import { isCalendarDay } from '../../../core/time/time-calendar-day.core.ts'
import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'

export const createMilestoneContract = {
  operationId: 'repository.milestone.createRepository',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/milestones', status: 201 },
  input: v.strictObject({
    requestId: v.pipe(v.string(), v.uuid()),
    title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(256)),
    state: v.optional(v.literal('open')),
    description: v.optional(v.pipe(v.string(), v.maxLength(2048)), ''),
    due_on: v.optional(
      v.nullable(
        v.pipe(
          v.string(),
          v.check((value: string) => isCalendarDay(value)),
        ),
      ),
      null,
    ),
  }),
  output: v.union([v.object({ status: v.literal('ok'), ...milestoneResource.entries }), failure]),
} as const

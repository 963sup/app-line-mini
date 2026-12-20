import * as v from 'valibot'
import type {
  CandidateChange,
  CandidateFields,
} from '../domain/channel-conversation-candidate.entity.ts'
import { isCalendarDay } from '../../../core/time/time-calendar-day.core.ts'

const date = v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/), v.check<string>(isCalendarDay))
export const candidateFields = v.object({
  kind: v.picklist(['task', 'event', 'announcement']),
  title: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200)),
  date: v.nullable(date),
  assignee: v.nullable(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100))),
}) satisfies v.GenericSchema<unknown, CandidateFields>

export const candidateChangeSchema = v.object({
  ...candidateFields.entries,
  target: v.nullable(v.string()),
  cancel: v.boolean(),
  sources: v.pipe(v.array(v.string()), v.minLength(1), v.maxLength(100)),
}) satisfies v.GenericSchema<unknown, CandidateChange>

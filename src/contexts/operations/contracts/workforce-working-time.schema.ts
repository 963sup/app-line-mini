import * as v from 'valibot'

const text = v.pipe(v.string(), v.trim(), v.nonEmpty())
const ms = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8.64e15))
const date = v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/))
const span = v.object({ from: ms, until: ms })
export const scheduleDayKind = v.picklist(['working-day', 'rest-day', 'regular-day-off'])
export const breakRuleSchema = v.picklist(['deduct-closed', 'paid'])

/** Trusted provisioning only. A period enumerates every local day including days off. */
export const workPeriodSchema = v.object({
  policyVersion: text,
  dailyLimitMs: ms,
  periodLimitMs: ms,
  breakRule: breakRuleSchema,
  attendanceRule: v.literal('closed-sessions'),
  plan: v.object({
    subject: text,
    version: text,
    calendarId: text,
    calendarVersion: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)),
    days: v.pipe(
      v.array(
        v.object({
          date,
          kind: scheduleDayKind,
          shifts: v.array(span),
        }),
      ),
      v.minLength(1),
      v.maxLength(366),
    ),
    holidays: v.array(
      v.object({
        date,
        eventId: text,
        basisId: text,
        change: v.optional(
          v.object({
            kind: v.picklist(['transfer', 'substitute']),
            to: date,
            agreementId: text,
            subject: text,
          }),
        ),
      }),
    ),
  }),
})
export type WorkPeriod = v.InferOutput<typeof workPeriodSchema>
export const workingTimeSchema = v.variant('status', [
  v.object({ status: v.picklist(['missing-plan', 'incomplete']), elapsedMs: ms }),
  v.object({
    status: v.literal('calculated'),
    elapsedMs: ms,
    days: v.pipe(
      v.array(
        v.object({
          date,
          kind: v.picklist([...scheduleDayKind.options, 'public-holiday']),
          policyVersion: text,
          scheduleVersion: text,
          calendarVersion: text,
          observedMs: ms,
          deductedMs: ms,
          workedMs: ms,
          regularMs: ms,
          overtimeCandidateMs: ms,
          periodWorkedMs: ms,
          periodLimitMs: ms,
        }),
      ),
      v.minLength(1),
    ),
  }),
])
export type WorkingTime = v.InferOutput<typeof workingTimeSchema>

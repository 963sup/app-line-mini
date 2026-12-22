import type { HumanRecord } from '../contracts/workforce-public.api.ts'
import { availableRequestDecisions } from '../domain/workforce-review-request-review.policy.ts'

/** Project already scoped records and fresh review intents, never storage metadata or write grants. */
export function projectHumanActivity(
  rows: ReadonlyArray<HumanRecord>,
  review: { subject: string; canReview: boolean; active: boolean; now: number },
) {
  return rows
    .map(
      ({
        id,
        subject,
        kind,
        status,
        from,
        until,
        reason,
        sessionId,
        destination,
        requestedAt,
        decidedBy,
        decidedAt,
      }) => ({
        id,
        subject,
        kind,
        status,
        from,
        requestedAt,
        availableReviewActions: review.active
          ? availableRequestDecisions(
              { subject, kind, status, requestedAt, until },
              review,
              review.now,
            )
          : [],
        ...(destination && { requiresArrival: true as const }),
        ...(until !== undefined && { until }),
        ...(reason !== undefined && { reason }),
        ...(sessionId !== undefined && { sessionId }),
        ...(decidedBy !== undefined && { decidedBy }),
        ...(decidedAt !== undefined && { decidedAt }),
      }),
    )
    .sort((a, b) => b.requestedAt - a.requestedAt)
}

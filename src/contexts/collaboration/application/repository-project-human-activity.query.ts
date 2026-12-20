import type { HumanRecord } from '../contracts/repository-public.api.ts'

/** Only project records already scoped by Human. Never forward storage metadata. */
export function projectHumanActivity(rows: ReadonlyArray<HumanRecord>) {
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

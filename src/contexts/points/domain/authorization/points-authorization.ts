/** Explicit delegation is bound to the current affiliation, not merely to the organization ID. */
export interface PointsAuthorization {
  enterpriseId: string
  organizationId: string
  affiliationVersion: number
  enabled: boolean
  version: number
  changedBy: string
  changedAt: number
}

/** A detach and rejoin cannot reactivate an old delegation. */
export function isActiveAuthorization(
  value: PointsAuthorization | undefined,
  affiliationVersion: number,
) {
  return value?.enabled === true && value.affiliationVersion === affiliationVersion
}

/** Versioned changes reject stale commands; an unchanged state at the current version is a no-op. */
export function setPointsAuthorization(
  enterpriseId: string,
  organizationId: string,
  affiliationVersion: number,
  previous: PointsAuthorization | undefined,
  expectedVersion: number,
  enabled: boolean,
  actorId: string,
  now: number,
): PointsAuthorization | undefined {
  const version = previous?.version ?? 0
  if (version !== expectedVersion || !Number.isSafeInteger(version + 1)) return
  return previous?.enabled === enabled && previous.affiliationVersion === affiliationVersion
    ? previous
    : {
        enterpriseId,
        organizationId,
        affiliationVersion,
        enabled,
        version: version + 1,
        changedBy: actorId,
        changedAt: now,
      }
}

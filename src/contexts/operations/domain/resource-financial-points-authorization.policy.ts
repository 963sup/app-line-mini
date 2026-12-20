import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import type { PointsChange } from './resource-financial-points-transaction.entity.ts'

/** Current issuer authority admits any movement. Delegation admits grants only.
 * The caller separately verifies holder eligibility and budget restrictions.
 */
export function mayChangePoints(
  action: PointsChange['action'],
  rights: { canManage: boolean; canGrant: boolean },
) {
  return rights.canManage || (rights.canGrant && action === 'grant')
}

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

/** A version number alone identifies neither party to a delegation. */
export function matchesDelegation(
  value: PointsAuthorization,
  enterpriseId: string,
  organizationId: string,
) {
  return value.enterpriseId === enterpriseId && value.organizationId === organizationId
}

/** A detach and rejoin cannot reactivate an old delegation. */
export function isActiveAuthorization(
  value: PointsAuthorization | undefined,
  enterpriseId: string,
  organizationId: string,
  affiliationVersion: number,
) {
  return (
    value?.enabled === true &&
    matchesDelegation(value, enterpriseId, organizationId) &&
    value.affiliationVersion === affiliationVersion
  )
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
  if (previous && !matchesDelegation(previous, enterpriseId, organizationId)) return
  const version = previous?.version ?? 0
  if (version !== expectedVersion || !Number.isSafeInteger(version) || version < 0) return
  if (previous?.enabled === enabled && previous.affiliationVersion === affiliationVersion)
    return previous
  if (!canAdvanceVersion(version)) return
  return {
    enterpriseId,
    organizationId,
    affiliationVersion,
    enabled,
    version: version + 1,
    changedBy: actorId,
    changedAt: now,
  }
}

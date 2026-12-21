import { taiwanCalendarSegments } from './workforce-taiwan-calendar.server.ts'
import { organizationWorkplaces } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-activity.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  isAccountMember,
  isOrganizationId,
  mayManageOwners,
} from '../../../contexts/governance/contracts/organization-public.api.ts'
import { readAccountOwnership } from '../account/account-collaboration.server.ts'
import {
  memberSessions,
  readActivitySession,
} from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts'
import { humanRecords } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-human.server.ts'
import { workPeriods } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-working-time.server.ts'
import {
  operateOrganizationTime,
  organizationObservations,
} from '../../../contexts/operations/contracts/workforce-application.api.ts'
import type { OrganizationTimeInput } from '../../../contexts/operations/contracts/workforce-public.api.ts'

export async function organizationWorkSource(
  scope: TransactionScope,
  organizationId: string,
  member: string,
) {
  const periods = await workPeriods(scope, organizationId, member)
  const origins = await organizationWorkplaces(scope, organizationId)
  return {
    ...periods,
    ...organizationObservations(
      organizationId,
      member,
      origins.map((origin) => ({
        ...origin,
        sessions: () => memberSessions(scope, origin, member),
        records: () =>
          humanRecords(
            scope,
            { ...origin, expectedOwnerGeneration: origin.ownerGeneration },
            (id) => readActivitySession(scope, origin, id),
          ).list(member),
      })),
    ),
  }
}
/** Bind organization governance and calendar sources to the authenticated operator. */
export async function organizationTimeForActor(
  { subject }: Principal,
  input: OrganizationTimeInput,
) {
  return operateOrganizationTime(subject, input, {
    unitOfWork: firestoreUnitOfWork(),
    isOrganization: isOrganizationId,
    ownership: (scope, id) => readAccountOwnership(id, scope),
    mayManage: mayManageOwners,
    isMember: isAccountMember,
    store: organizationWorkSource,
    currentCalendar: (day) => taiwanCalendarSegments(day, AbortSignal.timeout(5000)),
    now: Date.now,
  })
}

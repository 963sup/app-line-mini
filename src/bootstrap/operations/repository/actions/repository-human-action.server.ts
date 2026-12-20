import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import type { HumanInput } from '../../../../contexts/operations/contracts/workforce-public.api.ts'
import { operateHuman } from '../../../../contexts/operations/contracts/workforce-application.api.ts'
import { isOrganizationId } from '../../../../contexts/governance/contracts/organization-public.api.ts'
import { humanRecords } from '../../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-human.server.ts'
import { readActivitySession } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-activity.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { repositoryActivityAccess } from '../../resource/human/resource-access.server.ts'
import { projectHumanActivity } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function repositoryHumanActionForActor({ subject }: Principal, input: HumanInput) {
  const db = adminFirestore()
  return firestoreUnitOfWork(db).run((scope) =>
    operateHuman(subject, input, {
      access: () => repositoryActivityAccess(scope, input.repositoryId, subject, input.ownerId),
      records: () => humanRecords(scope, input, (id) => readActivitySession(scope, input, id)),
      isOrganization: isOrganizationId,
      project: projectHumanActivity,
      now: Date.now,
    }),
  )
}

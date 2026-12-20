import type { Principal } from '../../../../core/identity/principal.ts'
import type { HumanInput } from '../../../../contexts/operations/contracts/workforce-public.api.ts'
import { operateHuman } from '../../../../contexts/operations/contracts/workforce-application.api.ts'
import { isOrganizationId } from '../../../../contexts/governance/contracts/organization-public.api.ts'
import { humanRecords } from '../../../../infrastructure/persistence/workforce/firestore/human.server.ts'
import { readActivitySession } from '../../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { repositoryActivityAccess } from '../../resource/human/access.server.ts'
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

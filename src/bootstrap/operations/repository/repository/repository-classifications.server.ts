import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import {
  commitRepositoryWrite,
  readLabels,
  readMilestones,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/repository-classifications.server.ts'
import type {
  LabelTarget,
  LabelWrite,
  MilestoneWrite,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function manageLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & LabelWrite,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    commitRepositoryWrite(
      intent,
      access.canManage,
      firestoreClassifications(adminFirestore(), access.scope).saveLabel,
    ),
  )
}

export function manageMilestonesForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & MilestoneWrite,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    commitRepositoryWrite(
      intent,
      access.canManage,
      firestoreClassifications(adminFirestore(), access.scope).saveMilestone,
    ),
  )
}

export function readLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { target?: LabelTarget; milestone?: string },
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    readLabels(
      firestoreClassifications(adminFirestore(), access.scope).listLabels,
      intent.target,
      intent.milestone,
    ),
  )
}

export function readMilestonesForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { issueId?: string },
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    readMilestones(
      firestoreClassifications(adminFirestore(), access.scope).listMilestones,
      intent.issueId,
    ),
  )
}

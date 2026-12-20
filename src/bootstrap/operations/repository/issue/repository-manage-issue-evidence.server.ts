import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import { issueEvidenceWriter } from '../../../dependencies/repository/firestore/repository-issue-evidence.server.ts'
import {
  manageIssueEvidence,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { EvidenceReference } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function manageIssueEvidenceForActor(
  actor: Principal,
  input: EvidenceReference & { subject: string; repositoryId: string },
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, input), (access) =>
    manageIssueEvidence(
      input,
      access.canManage,
      issueEvidenceWriter(adminFirestore(), access.scope),
    ),
  )
}

import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { issueEvidenceWriter } from '../../../dependencies/repository/firestore/issue-evidence.server.ts'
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

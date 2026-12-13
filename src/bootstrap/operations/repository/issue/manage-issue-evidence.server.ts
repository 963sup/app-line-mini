import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { issueEvidenceWriter } from '../../../dependencies/repository/firestore/issue-evidence.server.ts'
import { manageIssueEvidence } from '../../../../contexts/repository/contracts/application.ts'
import type { EvidenceReference } from '../../../../contexts/repository/contracts/application.ts'

export async function manageIssueEvidenceForActor(
  actor: Principal,
  input: EvidenceReference & { subject: string; repositoryId: string },
) {
  const access = await resolveRepositoryOperationScope(actor, input)
  if (access.status !== 'ok') return access
  const { action, issueId, fileId, revisionId } = input
  return manageIssueEvidence(
    { action, issueId, fileId, revisionId },
    access.canManage,
    issueEvidenceWriter(adminFirestore(), access.scope),
  )
}

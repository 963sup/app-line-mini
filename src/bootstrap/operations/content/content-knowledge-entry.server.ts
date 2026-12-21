import { contentFileRevisionExists } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts'
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { operateKnowledgeEntry } from '../../../contexts/operations/contracts/resource-application.api.ts'
import type { KnowledgeEntryCommand } from '../../../contexts/operations/contracts/resource-application.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { knowledgeEntryStore } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-knowledge-entry.server.ts'
import { readRepositorySummary } from '../repository/repository-collaboration.server.ts'

export function performKnowledgeEntry(
  { subject }: Principal,
  command: KnowledgeEntryCommand,
  db = adminFirestore(),
) {
  return operateKnowledgeEntry(subject, command, {
    unitOfWork: firestoreUnitOfWork(db),
    repository: readRepositorySummary,
    store: knowledgeEntryStore,
    evidenceExists: (scope, repositoryId, ref) =>
      contentFileRevisionExists(scope, repositoryId, ref.fileId, ref.revisionId),
  })
}

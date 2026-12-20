import { contentFileRevisionExists } from './file/read-file-reference.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { operateKnowledgeEntry } from '../../../contexts/operations/contracts/resource-application.api.ts'
import type { KnowledgeEntryCommand } from '../../../contexts/operations/contracts/resource-application.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { knowledgeEntryStore } from '../../../infrastructure/persistence/resource/firestore/knowledge-entry.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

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

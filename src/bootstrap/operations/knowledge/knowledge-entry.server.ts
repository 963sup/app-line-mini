import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  operateKnowledgeEntry,
  type KnowledgeEntryCommand,
} from '../../../contexts/knowledge/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
import { knowledgeEntryStore } from '../../../infrastructure/persistence/knowledge/firestore/knowledge-entry.server.ts'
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

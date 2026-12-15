import { contentFileRevisionExists } from './file/read-file-reference.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { operateKnowledgeEntry } from '../../../contexts/content/contracts/application.ts'
import type { KnowledgeEntryCommand } from '../../../contexts/content/contracts/application.ts'
import { adminFirestore, firestoreUnitOfWork } from '../../../infrastructure/index.server.ts'
import { knowledgeEntryStore } from '../../../infrastructure/persistence/content/firestore/knowledge-entry.server.ts'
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

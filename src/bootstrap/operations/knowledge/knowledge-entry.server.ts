import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  manageKnowledgeEntry,
  type KnowledgeEntryCommand,
} from '../../../contexts/knowledge/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { knowledgeEntryStore } from '../../../infrastructure/persistence/knowledge/firestore/knowledge-entry.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

export function performKnowledgeEntry(
  { subject }: Principal,
  command: KnowledgeEntryCommand,
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const repository = await readRepositorySummary(scope, command.repositoryId, subject)
      if (!repository || repository.ownerId !== command.ownerId)
        return { status: 'not-found' } as const
      return manageKnowledgeEntry(
        command,
        {
          canManage: repository.ownerAccess?.canManage === true,
          archived: repository.archived,
          subject,
        },
        knowledgeEntryStore(db, tx, command, repository.ownerGeneration),
        (ref) => contentFileRevisionExists(scope, command.repositoryId, ref.fileId, ref.revisionId),
      )
    }),
  )
}

import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { firestoreUnitOfWork, readFirestoreSnapshot } from '../../../infrastructure/index.server.ts'
import { stableTupleKey } from '../../../infrastructure/persistence/firestore/stable-tuple-key.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import {
  archiveConversationAttachment,
  sameAttachmentTarget,
} from '../../../contexts/repository/contracts/application.ts'
import { publishFileRevision, writeFile } from '../../../contexts/resource/contracts/application.ts'
import type {
  AttachmentTarget,
  ConversationEvent,
} from '../../../contexts/repository/contracts/application.ts'
import { maxFileBytes } from '../../../contexts/resource/contracts/client.ts'
import {
  discardObject,
  stageRepositoryFile,
} from '../../../infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import { downloadConversationContent } from '../../../infrastructure/integrations/line/messaging/group/conversation-content.server.ts'
import { firestoreFiles } from '../../dependencies/content/firestore/files.server.ts'

/** Inject LINE download and Content publication; the source recheck and revision share one transaction. */
export function archiveLineAttachment(
  db: Firestore,
  event: Extract<ConversationEvent, { kind: 'message' | 'edit' }>,
  source: readonly [destination: string, groupId: string, policyId: string],
  authorize: (scope: TransactionScope) => Promise<AttachmentTarget | undefined>,
) {
  return archiveConversationAttachment(event, maxFileBytes, {
    authorize: () => readFirestoreSnapshot(db, authorize),
    download: downloadConversationContent,
    publish: (target, name, bytes) =>
      publishFileRevision(
        () => stageRepositoryFile(target.repositoryId, new File([new Uint8Array(bytes)], name)),
        (file) =>
          firestoreUnitOfWork(db).run(async (scope) => {
            const current = await authorize(scope)
            if (!sameAttachmentTarget(target, current)) return
            const requestId = stableTupleKey([...source, event.id])
            return writeFile(
              { action: 'create', requestId, title: name, file },
              true,
              firestoreFiles(db).writer({ ...target, ownerVersion: null }, scope),
            )
          }),
        discardObject,
      ),
  })
}

import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { publishFileRevision, writeFile } from '../../../contexts/content/contracts/application.ts'
import { maxFileBytes } from '../../../contexts/content/contracts/client.ts'
import {
  archiveConversationAttachment,
  sameAttachmentTarget,
  type AttachmentTarget,
  type ConversationEvent,
} from '../../../contexts/conversation/contracts/application.ts'
import {
  discardObject,
  stageRepositoryFile,
} from '../../../infrastructure/integrations/firebase/server/storage/objects.server.ts'
import { downloadConversationContent } from '../../../infrastructure/integrations/line/messaging/group/conversation-content.server.ts'
import { firestoreFiles } from '../../dependencies/content/firestore/files.server.ts'

/** Inject LINE download and Content publication; the source recheck and revision share one transaction. */
export function archiveLineAttachment(
  db: Firestore,
  event: Extract<ConversationEvent, { kind: 'message' | 'edit' }>,
  source: readonly [destination: string, groupId: string, policyId: string],
  authorize: (tx: Transaction) => Promise<AttachmentTarget | undefined>,
) {
  return archiveConversationAttachment(event, maxFileBytes, {
    authorize: () => db.runTransaction(authorize, { readOnly: true }),
    download: downloadConversationContent,
    publish: (target, name, bytes) =>
      publishFileRevision(
        () => stageRepositoryFile(target.repositoryId, new File([new Uint8Array(bytes)], name)),
        (file) =>
          db.runTransaction(async (tx) => {
            const current = await authorize(tx)
            if (!sameAttachmentTarget(target, current)) return
            const requestId = createHash('sha256')
              .update(JSON.stringify([...source, event.id]))
              .digest('hex')
            return writeFile(
              { action: 'create', requestId, title: name, file },
              true,
              firestoreFiles(db).writer({ ...target, ownerVersion: null }, tx),
            )
          }),
        discardObject,
      ),
  })
}

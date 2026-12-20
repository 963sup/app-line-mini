import { lineArchiveDownload } from '../../../contexts/communication/adapters/outbound/integrations/integrations-conversation-media.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { conversationTransactions } from '../../dependencies/repository/firestore/repository-conversation.server.ts'
import { stableTupleKey } from '../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'

import { archiveConversationAttachment } from '../../../contexts/communication/contracts/channel-application.api.ts'
import {
  publishFileRevision,
  writeFile,
} from '../../../contexts/operations/contracts/resource-application.api.ts'
import type {
  AttachmentTarget,
  ConversationEvent,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import { maxFileBytes } from '../../../contexts/operations/contracts/resource-client.api.ts'
import {
  discardObject,
  stageRepositoryBytes,
} from '../../../infrastructure/integrations/firebase-admin/storage/firebase-admin-objects.server.ts'
import { downloadConversationContent } from '../../../infrastructure/integrations/line/messaging/group/line-conversation-content.server.ts'
import type { firestoreFiles } from '../../dependencies/content/firestore/content-files.server.ts'

/** Inject LINE download and Content publication; the source recheck and revision share one transaction. */
export function archiveLineAttachment(
  ports: ReturnType<typeof conversationTransactions> &
    Pick<ReturnType<typeof firestoreFiles>, 'writer'>,
  event: Extract<ConversationEvent, { kind: 'message' | 'edit' }>,
  source: readonly [destination: string, groupId: string, policyId: string],
  authorize: (scope: TransactionScope) => Promise<AttachmentTarget | undefined>,
) {
  return archiveConversationAttachment(event, maxFileBytes, {
    authorize: () => ports.snapshot(authorize),
    download: lineArchiveDownload(downloadConversationContent),
    publish: (target, name, bytes, commit) =>
      publishFileRevision(
        () => stageRepositoryBytes(target.repositoryId, name, bytes),
        (file) =>
          ports.unit.run(async (scope) => {
            return commit(await authorize(scope), (verified, authorized) => {
              const requestId = stableTupleKey([...source, event.id])
              return writeFile(
                { action: 'create', requestId, title: name, file },
                authorized,
                ports.writer({ ...verified, ownerVersion: null }, scope),
              )
            })
          }),
        discardObject,
      ),
  })
}

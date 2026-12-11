import { createHash, randomUUID } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { writeFile } from '../../../contexts/content/contracts/application.ts'
import { maxFileBytes } from '../../../contexts/content/contracts/client.ts'
import type { ConversationEvent } from '../../../contexts/conversation/contracts/application.ts'
import {
  discardObject,
  saveObject,
} from '../../../infrastructure/integrations/firebase/server/storage/objects.server.ts'
import { downloadConversationContent } from '../../../infrastructure/integrations/line/messaging/group/conversation-content.server.ts'
import { firestoreFiles } from '../../dependencies/content/firestore/files.server.ts'

type AttachmentEvent = Extract<ConversationEvent, { kind: 'message' | 'edit' }>
type Target = { repositoryId: string; ownerId: string; subject: string }

/** Downloads only LINE-hosted originals. A second source check guards publication after upload. */
export async function archiveLineAttachment(
  db: Firestore,
  event: AttachmentEvent,
  source: readonly [destination: string, groupId: string, policyId: string],
  authorize: (tx: Transaction) => Promise<Target | undefined>,
) {
  if (
    event.kind !== 'message' ||
    !event.attachment ||
    event.externalContent ||
    (event.fileSize !== undefined && (event.fileSize < 1 || event.fileSize > maxFileBytes))
  )
    return
  const target = await db.runTransaction(authorize, { readOnly: true })
  if (!target) return
  const bytes = await downloadConversationContent(event.id, maxFileBytes)
  if (bytes && 'blocked' in bytes)
    throw new Error('LINE attachment download blocked (' + bytes.blocked + ')')
  if (!bytes?.byteLength) return

  const name =
    event.attachment === 'image'
      ? 'LINE-image-' + event.id
      : event.attachment === 'audio'
        ? 'LINE-audio-' + event.id
        : event.text
  const path = 'repositories/' + target.repositoryId + '/revisions/' + randomUUID()
  const requestId = createHash('sha256')
    .update(JSON.stringify([...source, event.id]))
    .digest('hex')
  const command = {
    action: 'create',
    requestId,
    title: name,
    file: {
      path,
      name,
      size: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    },
  } as const
  await saveObject(path, new File([new Uint8Array(bytes)], name))
  const result = await db.runTransaction(async (tx) => {
    const current = await authorize(tx)
    if (!current) return
    return writeFile(
      command,
      true,
      firestoreFiles(db).writer({ ...current, ownerVersion: null }, tx),
    )
  })
  // A failed transaction may have committed remotely. Only discard after an acknowledged result.
  if (result?.status !== 'ok' || result.path !== path) await discardObject(path)
}

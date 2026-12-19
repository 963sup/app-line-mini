import type {
  Conversation,
  ConversationEvent,
} from '../../../../domain/conversation/conversation.ts'

import type {
  AttachmentArchive,
  AttachmentTarget,
} from '../../../ports/out/conversation-services/conversation/attachment-archive.ts'

/** The source policy must be valid before download and again in the destination publication transaction. */
export async function archiveConversationAttachment(
  event: Extract<ConversationEvent, { kind: 'message' | 'edit' }>,
  maxBytes: number,
  ports: AttachmentArchive,
) {
  if (
    event.kind !== 'message' ||
    !event.attachment ||
    event.externalContent ||
    (event.fileSize !== undefined && (event.fileSize < 1 || event.fileSize > maxBytes))
  )
    return
  const target = await ports.authorize()
  if (!target) return
  const file = await ports.download(event.id, maxBytes, event.attachment, event.text)
  if (!file?.bytes.byteLength || file.bytes.byteLength > maxBytes) return
  const { name, bytes } = file
  return ports.publish(target, name, bytes, async (current, write) => {
    if (sameAttachmentTarget(target, current)) return write(target, true)
  })
}

/** Uploading under one owner must never publish into a changed ownership generation. */
export function sameAttachmentTarget(
  expected: AttachmentTarget,
  current: AttachmentTarget | undefined,
) {
  return (
    !!current &&
    expected.repositoryId === current.repositoryId &&
    expected.ownerId === current.ownerId &&
    expected.subject === current.subject &&
    expected.ownerGeneration === current.ownerGeneration
  )
}

/**
 * Resolve a current collected attachment. Both the pre-download read and final
 * publication call this policy against their own authorized snapshot.
 */
export async function authorizeAttachmentArchive(
  source: Conversation | undefined | (() => Promise<Conversation | undefined>),
  policyId: string,
  event: Extract<ConversationEvent, { kind: 'message' | 'edit' }>,
  ports: {
    permitted: (record: Conversation) => Promise<boolean>
    repository: (
      id: string,
      subject: string,
    ) => Promise<
      | {
          ownerId: string
          ownerGeneration: number
          archived: boolean
          ownerAccess?: { canManage: boolean }
        }
      | undefined
    >
  },
): Promise<AttachmentTarget | undefined> {
  const record = typeof source === 'function' ? await source() : source
  if (
    record?.policy.id !== policyId ||
    !record.policy.archiveAttachmentsToFiles ||
    !record.policy.authors.includes(event.author) ||
    !record.messages.some(
      (message) =>
        message.id === event.id &&
        message.at === event.at &&
        message.attachment === event.attachment,
    ) ||
    !(await ports.permitted(record))
  )
    return
  const { resource, subject } = record.policy
  const repository = await ports.repository(resource.id, subject)
  if (repository?.ownerAccess?.canManage && !repository.archived)
    return {
      repositoryId: resource.id,
      ownerId: repository.ownerId,
      ownerGeneration: repository.ownerGeneration,
      subject,
    }
}

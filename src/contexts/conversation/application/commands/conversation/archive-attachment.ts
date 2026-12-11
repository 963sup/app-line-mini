import type { ConversationEvent } from '../../../domain/conversation/conversation.ts'

export type AttachmentTarget = {
  repositoryId: string
  ownerId: string
  subject: string
  ownerGeneration: number
}

/** The source policy must be valid before download and again in the destination publication transaction. */
export async function archiveConversationAttachment(
  event: Extract<ConversationEvent, { kind: 'message' | 'edit' }>,
  maxBytes: number,
  ports: {
    authorize(): Promise<AttachmentTarget | undefined>
    download(
      id: string,
      maxBytes: number,
    ): Promise<Uint8Array | null | { blocked: number | 'missing-credential' }>
    publish(target: AttachmentTarget, name: string, bytes: Uint8Array): Promise<unknown>
  },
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
  const bytes = await ports.download(event.id, maxBytes)
  if (bytes && 'blocked' in bytes)
    throw new Error('LINE attachment download blocked (' + bytes.blocked + ')')
  if (!bytes?.byteLength || bytes.byteLength > maxBytes) return
  const name =
    event.attachment === 'image'
      ? 'LINE-image-' + event.id
      : event.attachment === 'audio'
        ? 'LINE-audio-' + event.id
        : event.text
  return ports.publish(target, name, bytes)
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

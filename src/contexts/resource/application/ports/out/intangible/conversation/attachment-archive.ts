import type { ConversationAttachment } from '../../../../../domain/intangible/conversation/conversation.ts'

export type AttachmentTarget = {
  repositoryId: string
  ownerId: string
  subject: string
  ownerGeneration: number
}

export interface AttachmentArchive {
  authorize: () => Promise<AttachmentTarget | undefined>
  download: (
    id: string,
    maxBytes: number,
    kind: ConversationAttachment,
    label: string,
  ) => Promise<{ name: string; bytes: Uint8Array } | null>
  publish: (
    target: AttachmentTarget,
    name: string,
    bytes: Uint8Array,
    commit: <T>(
      current: AttachmentTarget | undefined,
      write: (verified: AttachmentTarget, authorized: true) => Promise<T>,
    ) => Promise<T | undefined>,
  ) => Promise<unknown>
}

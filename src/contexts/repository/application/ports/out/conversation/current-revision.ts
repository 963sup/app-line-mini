/** Only an active, present source in the current ownership generation supplies a revision. */
export type CurrentConversationRevision = (target: {
  ownerId: string
  incarnation?: string
}) => Promise<{ revision: string } | undefined>

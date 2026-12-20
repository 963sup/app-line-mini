import type { ChatLink } from '../../domain/channel-endpoint-chat-link.aggregate.ts'

export type ChatLinkStore = {
  account: (subject: string) => Promise<ChatLink | undefined>
  challenge: (digest: string) => Promise<ChatLink | undefined>
  byChat: (bot: string, chat: string) => Promise<ChatLink | undefined>
  active: (subject: string) => Promise<boolean>
  save: (link: ChatLink) => Promise<void>
}

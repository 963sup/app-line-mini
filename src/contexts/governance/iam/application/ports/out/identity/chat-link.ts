export type ChatLink = { subject: string; changed: number; bot: string } & (
  | { state: 'closed' }
  | { state: 'issued'; challenge: string; expires: number }
  | { state: 'pending'; confirmation: string; expires: number; chat: string }
  | { state: 'linked'; chat: string; generation: string }
)
export type ChatLinkStore = {
  account: (subject: string) => Promise<ChatLink | undefined>
  challenge: (digest: string) => Promise<ChatLink | undefined>
  byChat: (bot: string, chat: string) => Promise<ChatLink | undefined>
  active: (subject: string) => Promise<boolean>
  save: (link: ChatLink) => Promise<void>
}

import type { Liff } from '@line/liff'

/** Official user-initiated LIFF message and share APIs, distinct from Messaging API delivery. */
export type LiffMessageProtocol = Pick<Liff, 'sendMessages' | 'shareTargetPicker'>

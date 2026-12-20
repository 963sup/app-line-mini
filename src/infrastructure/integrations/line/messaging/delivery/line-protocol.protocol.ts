import type { messagingApi } from '@line/bot-sdk'

/** Official send and validation operation types; the existing bounded runtime retains retry and reply-token ownership. */
export type DeliveryProtocol = Pick<
  messagingApi.MessagingApiClient,
  | 'broadcast'
  | 'multicast'
  | 'narrowcast'
  | 'pushMessage'
  | 'replyMessage'
  | 'getNarrowcastProgress'
  | 'validateBroadcast'
  | 'validateMulticast'
  | 'validateNarrowcast'
  | 'validatePush'
  | 'validateReply'
>

export type LineMessage = messagingApi.Message
export type PushRequest = messagingApi.PushMessageRequest
export type Delivery =
  | { method: 'pushMessage'; request: messagingApi.PushMessageRequest }
  | { method: 'multicast'; request: messagingApi.MulticastRequest }
  | { method: 'broadcast'; request: messagingApi.BroadcastRequest }
  | { method: 'narrowcast'; request: messagingApi.NarrowcastRequest }

export type GroupReplyScope = {
  groupId: string
  subject: string
  userId: string
  occurredAt: number
  revisions: Array<string>
}

import type { messagingApi } from '@line/bot-sdk'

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

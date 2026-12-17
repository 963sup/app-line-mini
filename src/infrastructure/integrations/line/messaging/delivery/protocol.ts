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

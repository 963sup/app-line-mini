import type { messagingApi } from '@line/bot-sdk'

/** Official media and chat-display operations; active media remains bounded by the runtime adapter. */
export type MessageContentProtocol = Pick<
  messagingApi.MessagingApiBlobClient,
  'getMessageContent' | 'getMessageContentPreview' | 'getMessageContentTranscodingByMessageId'
>

export type ChatDisplayProtocol = Pick<
  messagingApi.MessagingApiClient,
  'markMessagesAsRead' | 'markMessagesAsReadByToken' | 'showLoadingAnimation'
>

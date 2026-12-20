import type { messagingApi } from '@line/bot-sdk'

/** Official multi-person room operations, distinct from group APIs. */
export type RoomProtocol = Pick<
  messagingApi.MessagingApiClient,
  'getRoomMemberCount' | 'getRoomMemberProfile' | 'getRoomMembersIds' | 'leaveRoom'
>

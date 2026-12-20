import type { messagingApi } from '@line/bot-sdk'

/** Official group information and membership operations; these do not grant application access. */
export type GroupProtocol = Pick<
  messagingApi.MessagingApiClient,
  | 'getGroupSummary'
  | 'getGroupMemberCount'
  | 'getGroupMembersIds'
  | 'getGroupMemberProfile'
  | 'leaveGroup'
>

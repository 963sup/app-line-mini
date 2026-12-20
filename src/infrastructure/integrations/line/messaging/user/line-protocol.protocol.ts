import type { messagingApi } from '@line/bot-sdk'

/** Official user profile, follower, link and membership operations; permissions remain provider-specific. */
export type UserProtocol = Pick<
  messagingApi.MessagingApiClient,
  | 'getProfile'
  | 'getFollowers'
  | 'issueLinkToken'
  | 'getJoinedMembershipUsers'
  | 'getMembershipList'
  | 'getMembershipSubscription'
>

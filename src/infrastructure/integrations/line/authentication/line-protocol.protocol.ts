import type { channelAccessToken } from '@line/bot-sdk'

/** Official channel token management operations; token lifecycles and credential boundaries remain separate. */
export type ChannelTokenProtocol = Pick<
  channelAccessToken.ChannelAccessTokenClient,
  | 'getsAllValidChannelAccessTokenKeyIds'
  | 'issueChannelToken'
  | 'issueChannelTokenByJWT'
  | 'issueStatelessChannelToken'
  | 'revokeChannelToken'
  | 'revokeChannelTokenByJWT'
  | 'verifyChannelToken'
  | 'verifyChannelTokenByJWT'
  | 'issueStatelessChannelTokenByJWTAssertion'
  | 'issueStatelessChannelTokenByClientSecret'
>

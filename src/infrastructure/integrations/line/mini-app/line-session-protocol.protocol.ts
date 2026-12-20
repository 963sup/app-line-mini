import type { Liff } from '@line/liff'

/** Official LIFF session operations; source identity verification is not provided by these types. */
export type LiffSessionProtocol = Pick<
  Liff,
  'init' | 'ready' | 'id' | 'isLoggedIn' | 'login' | 'logout' | 'getAccessToken' | 'getIDToken'
>

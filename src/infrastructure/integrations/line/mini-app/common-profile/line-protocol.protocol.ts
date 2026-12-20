import type { Liff } from '@line/liff'

/** Official LIFF profile access; the backend still verifies identity and granted scope. */
export type CommonProfileProtocol = Pick<
  Liff,
  'getProfile' | 'getProfilePlus' | 'getDecodedIDToken'
>

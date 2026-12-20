import type { liff } from '@line/bot-sdk'

/** Official LIFF Server API administration; Login channel credentials are required at the existing server boundary. */
export type LiffAdministrationProtocol = Pick<
  liff.LiffClient,
  'addLIFFApp' | 'deleteLIFFApp' | 'getAllLIFFApps' | 'updateLIFFApp'
>

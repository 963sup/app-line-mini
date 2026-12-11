import type { Liff } from '@line/liff'

export function sessionFromLiff(sdk: Liff) {
  if (!sdk.isLoggedIn()) {
    if (sdk.isInClient()) return { state: 'expired' } as const
    return { state: 'login', sdk } as const
  }
  const idToken = sdk.getIDToken()
  return idToken ? ({ state: 'authenticated', idToken } as const) : ({ state: 'expired' } as const)
}

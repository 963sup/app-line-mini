import { lineEntries, resolveLineEntry } from '../../../../environments/line.ts'
import type { Liff } from '@line/liff'

let initialization: Promise<Liff> | undefined

function initializeLiff(start: (sdk: Liff) => Promise<void>) {
  initialization ??= import('@line/liff')
    .then(async ({ default: sdk }) => {
      await start(sdk)
      return sdk
    })
    .catch((error) => {
      initialization = undefined
      throw error
    })
  return initialization
}

/** Run after hydration, before changing the LIFF callback URL. */
export async function miniAppSdk() {
  const entry = resolveLineEntry(new URLSearchParams(window.location.search).get('lineEntry'))
  const mockLine = __FIREBASE_LOCAL__
  return initializeLiff(async (sdk) => {
    if (mockLine) {
      const { initMock } = await import('../../../../../mocks/line/mini-app/init-mock')
      await initMock(sdk)
    } else {
      await sdk.init({ liffId: lineEntries[entry].liffId, withLoginOnExternalBrowser: true })
    }
  })
}

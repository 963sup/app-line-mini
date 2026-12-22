import { lineEntries, resolveLineEntry } from '../../../../environments/environment-line.config.ts'
import type { LineEntry } from '../../../../environments/environment-line.config.ts'
import type { Liff } from '@line/liff'

let ready: Liff | undefined
let initialization: Promise<Liff> | undefined
let initializedEntry: LineEntry | undefined

function initializeLiff(entry: LineEntry, start: (sdk: Liff) => Promise<void>) {
  if (initializedEntry !== undefined && initializedEntry !== entry)
    throw Error('LINE LIFF 入口已變更，請由對應入口重新開啟')
  initializedEntry = entry
  initialization ??= import('@line/liff')
    .then(async ({ default: sdk }) => {
      await start(sdk)
      ready = sdk
      return sdk
    })
    .catch((error) => {
      // A failed SDK attempt may have consumed the URL hint. Retry only the pinned entry.
      initialization = undefined
      throw error
    })
  return initialization
}

/** Identify a LINE launch whose SDK-owned URL must be consumed before application navigation. */
export function hasLiffLaunchParameters(search: URLSearchParams) {
  return (
    [...search.keys()].some((key) => key.startsWith('liff.')) ||
    search.has('access_token') ||
    search.has('id_token') ||
    (search.has('code') && search.has('state')) ||
    (search.has('lineEntry') && Object.hasOwn(lineEntries, search.get('lineEntry') ?? ''))
  )
}

/** Run after hydration, before changing the LIFF callback URL. */
export async function miniAppSdk() {
  const hint = new URLSearchParams(window.location.search).get('lineEntry')
  const entry =
    hint !== null && Object.hasOwn(lineEntries, hint)
      ? resolveLineEntry(hint)
      : (initializedEntry ?? resolveLineEntry(hint))
  const mockLine = __FIREBASE_LOCAL__
  return initializeLiff(entry, async (sdk) => {
    if (mockLine) {
      const { initMock } = await import('../../../../../mocks/line/mini-app/line-init-mock.mock')
      await initMock(sdk)
    } else {
      await sdk.init({ liffId: lineEntries[entry].liffId, withLoginOnExternalBrowser: false })
    }
  })
}

/** A share gesture must not trigger a fresh login or wait for SDK initialization. */
export function readyMiniAppSdk() {
  return ready
}

/** External OAuth starts only from a deliberate sign-in gesture. */
export async function startLineLogin() {
  const sdk = await miniAppSdk()
  if (sdk.isLoggedIn()) return true
  if (sdk.isInClient()) throw Error('LINE login unavailable')
  sdk.login()
  return false
}

export async function needsLineGesture() {
  if (__FIREBASE_LOCAL__ || ready || initializedEntry) return false
  // Only a LINE WebView candidate needs the SDK to confirm automatic login.
  if (!/\bLine\//i.test(navigator.userAgent)) return true
  const { default: sdk } = await import('@line/liff')
  return !sdk.isInClient()
}

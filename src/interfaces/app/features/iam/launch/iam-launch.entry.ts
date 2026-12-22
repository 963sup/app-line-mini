import {
  hasLiffLaunchParameters,
  miniAppSdk,
  readyMiniAppSdk,
} from '../../../../../infrastructure/integrations/line/mini-app/line-initialize.protocol'

export const signedOut = 'workspace.signed-out'

type TelegramWindow = Window & { Telegram?: { WebApp?: { ready?: () => void } } }
let telegram = false

/** Launch hints select UI only. Keep Telegram isolation after the router drops the fragment. */
export function isTelegramLaunch() {
  const { location, Telegram } = window as TelegramWindow
  telegram ||=
    Boolean(Telegram?.WebApp) ||
    /(?:^|[?#&])tgWebApp(?:Data|Version|Platform|StartParam|ThemeParams)=/.test(
      location.hash + location.search,
    ) ||
    /\bTelegram\b/i.test(navigator.userAgent)
  return telegram
}

export function notifyEntryReady() {
  performance.mark('mini-app:frame')
  if (isTelegramLaunch()) {
    try {
      ;(window as TelegramWindow).Telegram?.WebApp?.ready?.()
    } catch {
      console.warn('Telegram ready unavailable')
    }
  }
}

export async function takeLineLaunch() {
  if (isTelegramLaunch() || sessionStorage.getItem(signedOut)) return
  if (hasLiffLaunchParameters(new URLSearchParams(window.location.search))) {
    performance.mark('mini-app:liff-start')
    // Warm only LINE connections, never the SDK on other providers.
    if (!__FIREBASE_LOCAL__ && typeof document !== 'undefined') {
      for (const origin of ['https://api.line.me', 'https://liffsdk.line-scdn.net']) {
        if (document.head.querySelector('link[rel="preconnect"][href="' + origin + '"]')) continue
        const link = document.createElement('link')
        link.rel = 'preconnect'
        link.href = origin
        link.crossOrigin = 'anonymous'
        document.head.append(link)
      }
    }
    const sdk = await miniAppSdk()
    performance.mark('mini-app:liff-ready')
    return sdk
  }
}

/** A deliberate return gesture uses only the already initialized LINE client. */
export function returnToLine() {
  const sdk = readyMiniAppSdk()
  if (!sdk?.isInClient()) return false
  sdk.closeWindow()
  return true
}

import { resolveLineEntry } from '../../../../environments/environment-line.config.ts'
import { miniAppUrl } from './line-url.protocol.ts'
import type { Liff } from '@line/liff'

type Picker = Pick<Liff, 'isApiAvailable' | 'shareTargetPicker'>

// Call during a user gesture. LINE may close the picker without confirming an outcome.
async function shareMessages(liff: Picker, messages: Parameters<Liff['shareTargetPicker']>[0]) {
  if (!liff.isApiAvailable('shareTargetPicker')) return 'unavailable'
  const result = await liff.shareTargetPicker(messages)
  return result?.status === 'success' ? 'sent' : 'unconfirmed'
}

export function shareText(liff: Picker, text: string) {
  return shareMessages(liff, [{ type: 'text', text }])
}

/** 使用 LINE 的分享介面傳遞個人推薦入口；網址本身不授予資源權限。 */
export function referralShareUrl(accountId: string) {
  const destination = new URL(miniAppUrl() + '/dashboard')
  destination.searchParams.set('ref', accountId)
  return lineShareUrl('邀請你加入 ' + destination.href)
}

/** Build a fresh official LIFF URL with the application destination, not old OAuth credentials. */
export function openCurrentMiniApp(location: Pick<Location, 'pathname' | 'search' | 'hash'>) {
  const params = new URLSearchParams(location.search)
  const entry = resolveLineEntry(params.get('lineEntry'))
  const isProtocolKey = (key: string) =>
    key.startsWith('liff.') ||
    ['code', 'state', 'access_token', 'id_token', 'refresh_token'].includes(key)
  // Snapshot keys because deleting during live iteration can skip the next key.
  for (const key of Array.from(params.keys())) if (isProtocolKey(key)) params.delete(key)
  const query = params.toString()
  // Application fragments (including invitation capabilities) must survive; never forward OAuth fragments.
  const fragment = new URLSearchParams(location.hash.slice(1))
  const hash = [...fragment.keys()].some(isProtocolKey) ? '' : location.hash
  return miniAppUrl(entry) + location.pathname + (query ? '?' + query : '') + hash
}

/** Open LINE's text composer. Following the URL does not confirm delivery. */
export function lineShareUrl(text: string) {
  return 'https://line.me/R/share?text=' + encodeURIComponent(text)
}

export function registrationChatUrl(id: unknown) {
  if (typeof id === 'string' && /^@[A-Za-z0-9._-]{1,32}$/.test(id))
    return (
      'https://line.me/R/oaMessage/' + encodeURIComponent(id) + '/?' + encodeURIComponent('註冊')
    )
}

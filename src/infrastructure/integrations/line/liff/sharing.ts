import { miniAppUrl } from '../mini-app/url.ts'
import type { Liff } from '@line/liff'

type Picker = Pick<Liff, 'isApiAvailable' | 'shareTargetPicker'>

// Call during a user gesture. LINE may close the picker without confirming an outcome.
export async function shareMessages(
  liff: Picker,
  messages: Parameters<Liff['shareTargetPicker']>[0],
) {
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
  return 'https://line.me/R/share?text=' + encodeURIComponent('邀請你加入 ' + destination.href)
}

/** 外部瀏覽器回到官方入口時保留原站內目的地與推薦參數。 */
export function openCurrentMiniApp(location: Pick<Location, 'pathname' | 'search' | 'hash'>) {
  const params = new URLSearchParams(location.search)
  for (const key of ['code', 'state', 'liff.state', 'access_token', 'id_token']) params.delete(key)
  const query = params.toString()
  return miniAppUrl() + location.pathname + (query ? '?' + query : '')
}

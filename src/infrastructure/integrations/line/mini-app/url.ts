import { lineEntries } from '../../../../environments/line.ts'
import type { LineEntry } from '../../../../environments/line.ts'

/** 依入口選擇 LINE 官方網址，呼叫端可附加站內目的路徑。 */
export function miniAppUrl(entry: LineEntry = 'miniApp') {
  const origin = entry === 'miniApp' ? 'https://miniapp.line.me/' : 'https://liff.line.me/'
  return origin + lineEntries[entry].liffId
}

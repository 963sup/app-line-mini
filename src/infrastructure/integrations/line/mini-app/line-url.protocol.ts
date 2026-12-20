import { lineEntries } from '../../../../environments/environment-line.config.ts'
import type { LineEntry } from '../../../../environments/environment-line.config.ts'

export function participationPath(
  action:
    | 'check-in'
    | 'check-out'
    | 'movement'
    | 'cancel-movement'
    | 'break'
    | 'leave'
    | 'correction'
    | 'history'
    | 'review',
) {
  return '/quick/participation?action=' + action
}

export function participationUrl(action: Parameters<typeof participationPath>[0]) {
  return miniAppUrl() + participationPath(action)
}

/** 依入口選擇 LINE 官方網址，呼叫端可附加站內目的路徑。 */
export function miniAppUrl(entry: LineEntry = 'miniApp') {
  const origin = entry === 'miniApp' ? 'https://miniapp.line.me/' : 'https://liff.line.me/'
  return origin + lineEntries[entry].liffId
}

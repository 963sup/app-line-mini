const loginChannelId = '2013092569'

/** LINE 公開識別碼可由瀏覽器及伺服器共用，Channel 憑證保留於伺服器設定。 */
export const lineEntries = {
  miniApp: { channelId: '2011311658', liffId: '2011311658-kM7IbHLi' },
  full: { channelId: loginChannelId, liffId: '2013092569-1n0o16Ke' },
  tall: { channelId: loginChannelId, liffId: '2013092569-ouHIeb2u' },
  compact: { channelId: loginChannelId, liffId: '2013092569-ogQ2tgsr' },
} as const

export type LineEntry = keyof typeof lineEntries

/** LIFF 端點的公開入口提示只用於選擇 SDK 設定。伺服器另外驗證 Token audience。 */
export function resolveLineEntry(value: string | null): LineEntry {
  return value === 'full' || value === 'tall' || value === 'compact' ? value : 'miniApp'
}

export function required(name: 'LINE_CHANNEL_SECRET' | 'LINE_CHANNEL_ACCESS_TOKEN' | 'LINE_LOGIN_CHANNEL_ID' | 'LINE_MINI_APP_CHANNEL_SECRET' | 'LINE_LOGIN_CHANNEL_ACCESS_TOKEN' | 'VITE_LIFF_ID') {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`缺少設定 ${name}`)
  return value
}

export function miniAppUrl(liffId: string) {
  return 'https://miniapp.line.me/' + encodeURIComponent(liffId)
}

export async function upstream(url: URL | string, init?: RequestInit) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`.trim())
  return response
}

export function requiredProviderKey(name: string) {
  const value = process.env[name]?.trim()
  if (!value) throw new Error('服務未設定')
  return value
}

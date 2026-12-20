import { telegramToken } from './telegram-bot.server.ts'
import { createHmac, timingSafeEqual } from 'node:crypto'

/** Verify the exact Telegram initData. Proof is short-lived, reusable and never a session. */
function verifyMiniAppData(raw: string, token: string, now = Math.floor(Date.now() / 1000)) {
  if (
    telegramToken(token) !== token ||
    !Number.isSafeInteger(now) ||
    !raw ||
    raw.length > 16384 ||
    raw.startsWith('?') ||
    /%(?![0-9a-f]{2})/i.test(raw)
  )
    return
  const fields = new URLSearchParams(raw)
  const keys = new Set<string>()
  for (const [key, value] of fields) {
    if (keys.has(key) || !/^[a-zA-Z0-9_]+$/.test(key) || /[\r\n\uFFFD]/.test(value)) return
    keys.add(key)
  }
  const hash = fields.get('hash')
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return
  fields.delete('hash')
  fields.sort()
  const check = Array.from(fields, ([key, value]) => key + '=' + value).join('\n')
  const key = createHmac('sha256', 'WebAppData').update(token).digest()
  if (!timingSafeEqual(createHmac('sha256', key).update(check).digest(), Buffer.from(hash, 'hex')))
    return
  const date = fields.get('auth_date')
  if (!date || !/^\d{1,12}$/.test(date) || Number(date) > now || now - Number(date) > 300) return
  try {
    const user: unknown = JSON.parse(fields.get('user') ?? '')
    if (
      !user ||
      typeof user !== 'object' ||
      !('id' in user) ||
      typeof user.id !== 'number' ||
      !Number.isSafeInteger(user.id) ||
      user.id < 1 ||
      ('is_bot' in user && user.is_bot !== false)
    )
      return
    return { botId: token.split(':')[0], userId: String(user.id), authenticatedAt: Number(date) }
  } catch {
    return
  }
}

export function configuredMiniAppVerifier(value: string | undefined) {
  const token = telegramToken(value)
  return token ? (raw: string) => verifyMiniAppData(raw, token) : undefined
}

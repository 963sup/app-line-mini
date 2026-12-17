import { timingSafeEqual } from 'node:crypto'

type Dependencies = {
  secret: string | undefined
  readBoundedBody: (request: Request) => Promise<Uint8Array | null>
  answerPing:
    | undefined
    | ((
        updateId: number,
        chatId: number,
      ) => Promise<'accepted' | 'duplicate' | 'claim-failed' | 'unconfirmed'>)
}

function status(code: number) {
  return new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } })
}

/** Authenticate before reading the body and dispatch only a verified private /ping.
 * Never infer application permissions from a Telegram identity.
 */
export async function receiveTelegramWebhook(
  request: Request,
  { secret, readBoundedBody, answerPing }: Dependencies,
) {
  if (!answerPing) return new Response(null, { status: 503 })
  if (!secret || !/^[A-Za-z0-9_-]{1,256}$/.test(secret)) return status(503)
  const provided = Buffer.from(request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '')
  if (provided.length !== secret.length || !timingSafeEqual(provided, Buffer.from(secret)))
    return status(403)

  let update
  try {
    const bytes = await readBoundedBody(request)
    if (!bytes) return status(400)
    update = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return status(400)
  }
  if (!Number.isSafeInteger(update?.update_id) || update.update_id < 0) return status(400)
  const message = update.message
  if (message?.text !== '/ping' || message.chat?.type !== 'private') return status(204)
  const chatId = message.chat.id
  if (
    !Number.isSafeInteger(chatId) ||
    chatId <= 0 ||
    message.from?.id !== chatId ||
    message.from.is_bot !== false
  )
    return status(400)

  switch (await answerPing(update.update_id, chatId)) {
    case 'claim-failed':
      return status(503)
    case 'unconfirmed':
      return status(502)
    case 'duplicate':
    case 'accepted':
      return status(204)
  }
}

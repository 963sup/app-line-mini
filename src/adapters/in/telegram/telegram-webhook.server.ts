import { timingSafeEqual } from 'node:crypto'

type Outcome = 'accepted' | 'duplicate' | 'claim-failed' | 'unconfirmed'
type Dependencies = {
  secret: string | undefined
  readBoundedBody: (request: Request) => Promise<Uint8Array | null>
  answerLink?:
    | ((id: number, target: { chatId: number; text: string; observed: number }) => Promise<Outcome>)
    | undefined
  answerSettings?: ((id: number, queryId: string) => Promise<Outcome>) | undefined
  answerCallback?: ((updateId: number, queryId: string) => Promise<Outcome>) | undefined
  answerPing: undefined | ((updateId: number, chatId: number) => Promise<Outcome>)
}

function status(code: number) {
  return new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } })
}

/** Authenticate before reading the body and dispatch only registered private commands.
 * Never infer application permissions from a Telegram identity.
 */
export async function receiveTelegramWebhook(
  request: Request,
  { secret, readBoundedBody, answerPing, answerLink, answerSettings, answerCallback }: Dependencies,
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
  const query = update.callback_query
  if (query !== undefined) {
    if (update.message !== undefined) return status(400)
    if (
      (query?.data !== 'ping:v1' && query?.data !== 'settings:v1') ||
      query.message?.chat?.type !== 'private'
    )
      return status(204)
    const user = query.from
    if (
      typeof query.id !== 'string' ||
      !/^[!-~]{1,256}$/.test(query.id) ||
      user?.is_bot !== false ||
      !Number.isSafeInteger(user.id) ||
      user.id <= 0 ||
      query.message.chat.id !== user.id ||
      query.game_short_name !== undefined ||
      query.inline_message_id !== undefined
    )
      return status(400)
    const answer = query.data === 'settings:v1' ? answerSettings : answerCallback
    if (!answer) return status(503)
    return result(await answer(update.update_id, query.id))
  }
  const message = update.message
  if (message?.chat?.type !== 'private' || typeof message.text !== 'string') return status(204)
  const link = /^\/(?:help|stop|link [A-Za-z0-9_-]{24})$/.test(message.text)
  if (!link && message.text !== '/ping') return status(204)
  const chatId = message.chat.id
  if (
    !Number.isSafeInteger(chatId) ||
    chatId <= 0 ||
    message.from?.id !== chatId ||
    message.from.is_bot !== false
  )
    return status(400)

  if (link) {
    if (
      !Number.isSafeInteger(message.date) ||
      message.date <= 0 ||
      message.forward_origin ||
      message.via_bot ||
      message.sender_chat ||
      message.business_connection_id
    )
      return status(400)
    if (!answerLink) return status(503)
    return result(
      await answerLink(update.update_id, {
        chatId,
        text: message.text,
        observed: message.date * 1000,
      }),
    )
  }
  return result(await answerPing(update.update_id, chatId))
}
function result(outcome: Outcome) {
  switch (outcome) {
    case 'claim-failed':
      return status(503)
    case 'unconfirmed':
      return status(502)
    case 'duplicate':
    case 'accepted':
      return status(204)
  }
}

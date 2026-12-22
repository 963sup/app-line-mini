import { receiveMiniAppIdentity } from '../../../telegram/telegram-mini-app.server.ts'
import { readBoundedBody } from '../../../../../../../infrastructure/http/request/http-bounded-body.server.ts'
import { telegramIdentity } from '../../../../../../../bootstrap/operations/telegram/telegram-public.server.ts'

/** Supply bounded HTTP input to the Telegram proof verifier without creating a session. */
export function POST({ request }: { request: Request }) {
  return receiveMiniAppIdentity(request, { read: readBoundedBody, ...telegramIdentity() })
}

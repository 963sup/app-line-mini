import { createFileRoute } from '@tanstack/react-router'
import { handleTelegramWebhook } from '../../../../bootstrap/operations/telegram/telegram-public.server.ts'

/** Telegram's server-to-server callback. Authentication precedes body parsing. */
export const Route = createFileRoute('/api/telegram/webhook')({
  server: { handlers: { POST: ({ request }) => handleTelegramWebhook(request) } },
})

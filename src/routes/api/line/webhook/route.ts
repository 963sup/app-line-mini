import { createFileRoute } from '@tanstack/react-router'
import { handleLineWebhook } from '../../../../bootstrap/operations/line-messaging/line-messaging-public.server.ts'

export const Route = createFileRoute('/api/line/webhook')({
  server: { handlers: { POST: ({ request }) => handleLineWebhook(request) } },
})

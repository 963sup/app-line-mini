import { createFileRoute } from '@tanstack/react-router'
import { handleLineWebhook } from '../../../../bootstrap/operations/line-messaging/line-webhook.server'

export const Route = createFileRoute('/api/line/webhook')({
  server: { handlers: { POST: ({ request }) => handleLineWebhook(request) } },
})

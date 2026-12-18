import { createFileRoute } from '@tanstack/react-router'
import { handleLineWebhook } from '../../../../bootstrap/operations/line-messaging/index.server.ts'

export const Route = createFileRoute('/api/line/webhook')({
  server: { handlers: { POST: ({ request }) => handleLineWebhook(request) } },
})

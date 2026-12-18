import { createFileRoute } from '@tanstack/react-router'
import { handleTelegramIdentity } from '../../../../bootstrap/operations/telegram/index.server.ts'

export const Route = createFileRoute('/api/telegram/identity')({
  server: { handlers: { POST: ({ request }) => handleTelegramIdentity(request) } },
})

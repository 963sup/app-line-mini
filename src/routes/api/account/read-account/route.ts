import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/account/directory/read-account.http.server.ts'

export const Route = createFileRoute('/api/account/read-account')({
  server: { handlers: { POST } },
})

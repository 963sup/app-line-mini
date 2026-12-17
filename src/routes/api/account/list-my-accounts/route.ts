import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/account/directory/list-my-accounts.http.server.ts'

export const Route = createFileRoute('/api/account/list-my-accounts')({
  server: { handlers: { POST } },
})

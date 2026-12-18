import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/iam/ownership/manage-owners.http.server.ts'

export const Route = createFileRoute('/api/account/manage-owners')({
  server: { handlers: { POST } },
})

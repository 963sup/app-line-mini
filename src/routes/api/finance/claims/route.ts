import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/resource/financial/expense-claim/expense-claim.http.server.ts'

export const Route = createFileRoute('/api/finance/claims')({
  server: { handlers: { POST } },
})

import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/iam/membership/change-owner-eligibility.http.server.ts'

export const Route = createFileRoute('/api/iam/change-owner-eligibility')({
  server: { handlers: { POST } },
})

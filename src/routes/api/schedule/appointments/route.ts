import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/schedule/appointment.http.server.ts'

export const Route = createFileRoute('/api/schedule/appointments')({
  server: { handlers: { POST } },
})

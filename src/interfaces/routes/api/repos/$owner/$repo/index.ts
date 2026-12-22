import { createFileRoute } from '@tanstack/react-router'
import { readAddress } from '../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/read-address.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/')({
  server: { handlers: { GET: readAddress } },
})

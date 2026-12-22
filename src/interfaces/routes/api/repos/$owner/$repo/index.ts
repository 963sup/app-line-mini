import { createFileRoute } from '@tanstack/react-router'
import {
  DELETE,
  PATCH,
} from '../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/manage-repository.http.server.ts'
import { readAddress } from '../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/read-address.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/')({
  server: { handlers: { GET: readAddress, PATCH, DELETE } },
})

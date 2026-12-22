import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/label/list-labels.http.server.ts'

import { POST } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/label/create-label.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/labels')({
  server: { handlers: { GET, POST } },
})

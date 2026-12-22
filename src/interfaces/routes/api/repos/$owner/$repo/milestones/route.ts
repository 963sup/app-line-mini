import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/milestone/list-milestones.http.server.ts'

import { POST } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/milestone/create-milestone.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/milestones')({
  server: { handlers: { GET, POST } },
})

import { createFileRoute } from '@tanstack/react-router'
import {
  addUserItem,
  listUserItems,
} from '../../../../../../../../contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts'

export const Route = createFileRoute('/api/users/$username/projectsV2/$project_number/items')({
  server: { handlers: { GET: listUserItems, POST: addUserItem } },
})

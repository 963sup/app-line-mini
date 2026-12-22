import { createFileRoute } from '@tanstack/react-router'
import {
  addOrganizationItem,
  listOrganizationItems,
} from '../../../../../../../../contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org/projectsV2/$project_number/items')({
  server: { handlers: { GET: listOrganizationItems, POST: addOrganizationItem } },
})

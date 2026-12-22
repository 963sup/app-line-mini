import { createFileRoute } from '@tanstack/react-router'
import { deleteOrganizationItem } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org/projectsV2/$project_number/items/$item_id')({
  server: { handlers: { DELETE: deleteOrganizationItem } },
})

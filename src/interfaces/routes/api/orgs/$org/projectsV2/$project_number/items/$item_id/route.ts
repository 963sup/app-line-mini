import { createFileRoute } from '@tanstack/react-router'
import {
  deleteOrganizationItem,
  readOrganizationItem,
  updateOrganizationItem,
} from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org/projectsV2/$project_number/items/$item_id')({
  server: {
    handlers: {
      PATCH: updateOrganizationItem,
      GET: readOrganizationItem,
      DELETE: deleteOrganizationItem,
    },
  },
})

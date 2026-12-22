import { createFileRoute } from '@tanstack/react-router'
import { listOrganizationProjects } from '../../../../../../contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org/projectsV2')({
  server: { handlers: { GET: listOrganizationProjects } },
})

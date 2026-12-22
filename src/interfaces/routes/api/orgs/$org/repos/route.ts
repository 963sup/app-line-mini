import { createFileRoute } from '@tanstack/react-router'
import {
  createOrganizationRepository,
  listOrganizationRepositories,
} from '../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/repositories.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org/repos')({
  server: { handlers: { GET: listOrganizationRepositories, POST: createOrganizationRepository } },
})

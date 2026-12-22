import {
  readOrganization,
  updateOrganization,
} from '../../../../../contexts/governance/adapters/inbound/http/iam/ownership/named-settings.http.server.ts'
import { createFileRoute } from '@tanstack/react-router'
import { deleteOrganization } from '../../../../../contexts/governance/adapters/inbound/http/iam/ownership/named-removal.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org')({
  server: {
    handlers: { PATCH: updateOrganization, GET: readOrganization, DELETE: deleteOrganization },
  },
})

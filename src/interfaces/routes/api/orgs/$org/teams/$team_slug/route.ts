import {
  readTeam,
  updateTeam,
} from '../../../../../../../contexts/governance/adapters/inbound/http/iam/ownership/named-settings.http.server.ts'
import { createFileRoute } from '@tanstack/react-router'
import { deleteTeam } from '../../../../../../../contexts/governance/adapters/inbound/http/iam/ownership/named-removal.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org/teams/$team_slug')({
  server: { handlers: { PATCH: updateTeam, GET: readTeam, DELETE: deleteTeam } },
})

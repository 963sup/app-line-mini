import { createFileRoute } from '@tanstack/react-router'
import {
  grantMember,
  readTeamMember,
  revokeMember,
} from '../../../../../../../../../contexts/governance/adapters/inbound/http/iam/membership/named-membership.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org/teams/$team_slug/memberships/$username')({
  server: { handlers: { GET: readTeamMember, PUT: grantMember, DELETE: revokeMember } },
})

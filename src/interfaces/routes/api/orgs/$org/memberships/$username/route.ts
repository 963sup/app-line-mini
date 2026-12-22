import { createFileRoute } from '@tanstack/react-router'
import {
  addMember,
  readMember,
  removeMember,
} from '../../../../../../../contexts/governance/adapters/inbound/http/iam/membership/named-membership.http.server.ts'

export const Route = createFileRoute('/api/orgs/$org/memberships/$username')({
  server: { handlers: { GET: readMember, PUT: addMember, DELETE: removeMember } },
})

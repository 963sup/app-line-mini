import * as v from 'valibot'
import { activeTeamMembership, teamAddress } from './organization-membership-rest-fields.schema.ts'

export const grantMemberContract = {
  operationId: 'organization.membership.grantMember',
  authentication: 'required',
  http: {
    method: 'PUT',
    path: '/api/orgs/$org/teams/$team_slug/memberships/$username',
    status: 200,
  },
  input: v.strictObject({ ...teamAddress, role: v.optional(v.picklist(['member', 'maintainer'])) }),
  output: activeTeamMembership,
} as const

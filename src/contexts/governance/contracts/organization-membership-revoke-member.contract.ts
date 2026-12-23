import * as v from 'valibot'
import { membershipRemoved, teamAddress } from './organization-membership-rest-fields.schema.ts'

export const revokeMemberContract = {
  operationId: 'organization.membership.revokeMember',
  authentication: 'required',
  http: {
    method: 'DELETE',
    path: '/api/orgs/$org/teams/$team_slug/memberships/$username',
    status: 204,
  },
  input: v.strictObject({ ...teamAddress }),
  output: membershipRemoved,
} as const

import * as v from 'valibot'
import {
  activeTeamMembership,
  teamMembershipPath,
} from './organization-membership-rest-fields.schema.ts'

export const readTeamMemberContract = {
  operationId: 'organization.membership.readTeamMember',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/orgs/$org/teams/$team_slug/memberships/$username',
    status: 200,
  },
  input: v.strictObject(teamMembershipPath),
  output: activeTeamMembership,
} as const

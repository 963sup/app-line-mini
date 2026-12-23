import * as v from 'valibot'
import {
  activeOrganizationMembership,
  membershipAddress,
} from './organization-membership-rest-fields.schema.ts'

export const addMemberContract = {
  operationId: 'organization.membership.addMember',
  authentication: 'required',
  http: { method: 'PUT', path: '/api/orgs/$org/memberships/$username', status: 200 },
  input: v.strictObject({ ...membershipAddress, role: v.optional(v.literal('member')) }),
  output: activeOrganizationMembership,
} as const

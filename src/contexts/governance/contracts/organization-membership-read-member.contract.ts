import * as v from 'valibot'
import {
  activeOrganizationMembership,
  membershipPath,
} from './organization-membership-rest-fields.schema.ts'

export const readMemberContract = {
  operationId: 'organization.membership.readMember',
  authentication: 'required',
  http: { method: 'GET', path: '/api/orgs/$org/memberships/$username', status: 200 },
  input: v.strictObject(membershipPath),
  output: activeOrganizationMembership,
} as const

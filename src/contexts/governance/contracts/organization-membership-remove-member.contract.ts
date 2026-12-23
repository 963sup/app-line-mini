import * as v from 'valibot'
import {
  membershipAddress,
  membershipRemoved,
} from './organization-membership-rest-fields.schema.ts'

export const removeMemberContract = {
  operationId: 'organization.membership.removeMember',
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/orgs/$org/memberships/$username', status: 204 },
  input: v.strictObject({ ...membershipAddress }),
  output: membershipRemoved,
} as const

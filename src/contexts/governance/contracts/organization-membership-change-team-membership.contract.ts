import { resourceFieldSchema } from './organization-resource-fields.schema.ts'
import {
  governanceScope,
  teamChangeOutput as output,
} from './organization-ownership-input.schema.ts'
import * as v from 'valibot'
import { isTeamId } from './organization-account-selection.schema.ts'

const scope = {
  ...governanceScope,
  teamId: v.custom<string>(isTeamId),
  userId: resourceFieldSchema,
}

const actions = {
  grant: {
    operationId: 'iam.teamMembership.grant',
    input: v.pipe(
      v.strictObject({
        ...scope,
        action: v.literal('grant'),
        role: v.optional(v.picklist(['member', 'maintainer'])),
      }),
      v.check(({ teamId, accountId }) => teamId.startsWith(accountId + '/')),
      v.transform(({ role, ...member }) => (role === undefined ? member : { ...member, role })),
    ),
  },
  revoke: {
    operationId: 'iam.teamMembership.revoke',
    input: v.pipe(
      v.strictObject({ ...scope, action: v.literal('revoke'), role: v.optional(v.undefined()) }),
      v.check(({ teamId, accountId }) => teamId.startsWith(accountId + '/')),
      v.transform(({ role: _role, ...member }) => member),
    ),
  },
}

export const changeTeamMembershipContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/iam/team-memberships', status: 200 },
  actions,
  input: v.union([actions.grant.input, actions.revoke.input]),
  output,
} as const

import {
  governanceScope,
  teamChangeOutput as output,
} from './organization-ownership-input.schema.ts'
import * as v from 'valibot'
import { parsedResourceInput } from '../../../core/resource/resource-input.core.ts'
import { parseChangeTeamMembershipInput } from './organization-change-team-membership-input.schema.ts'
import { isTeamId } from './organization-account-selection.schema.ts'

const scope = {
  ...governanceScope,
  teamId: v.custom<string>(isTeamId),
  userId: v.string(),
}

const actions = {
  grant: {
    operationId: 'iam.teamMembership.grant',
    input: parsedResourceInput(
      {
        ...scope,
        action: v.literal('grant'),
        role: v.optional(v.picklist(['member', 'maintainer'])),
      },
      parseChangeTeamMembershipInput,
    ),
  },
  revoke: {
    operationId: 'iam.teamMembership.revoke',
    input: parsedResourceInput(
      {
        ...scope,
        action: v.literal('revoke'),
      },
      parseChangeTeamMembershipInput,
    ),
  },
}

export const changeTeamMembershipContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/iam/change-team-membership', status: 200 },
  actions,
  input: v.union([actions.grant.input, actions.revoke.input]),
  output,
} as const

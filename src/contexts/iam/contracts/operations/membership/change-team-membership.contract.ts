import * as v from 'valibot'
import { parsedResourceInput } from '../../../../../core/resource/input.ts'
import { parseChangeTeamMembershipInput } from './change-team-membership.input.ts'
import { isOwnerAccountId, isTeamId } from '../../account-selection.ts'

const scope = {
  accountId: v.custom<string>(isOwnerAccountId),
  expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  teamId: v.custom<string>(isTeamId),
  userId: v.string(),
}

const output = v.union([
  v.object({ status: v.literal('ok'), version: v.number() }),
  v.object({
    status: v.picklist(['invalid', 'forbidden', 'conflict', 'not-found', 'unauthenticated']),
  }),
])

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

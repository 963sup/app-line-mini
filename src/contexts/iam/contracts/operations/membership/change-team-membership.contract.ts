import * as v from 'valibot'
import { parsedOperationInput } from '../../../../../core/operation/parsed-input.ts'
import { parseChangeTeamMembershipInput } from './change-team-membership.input.ts'
import { isOwnerAccountId, isTeamId } from '../../../../account/contracts/index.ts'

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
    input: parsedOperationInput(
      {
        ...scope,
        action: v.literal('grant'),
      },
      parseChangeTeamMembershipInput,
    ),
  },
  revoke: {
    operationId: 'iam.teamMembership.revoke',
    input: parsedOperationInput(
      {
        ...scope,
        action: v.literal('revoke'),
      },
      parseChangeTeamMembershipInput,
    ),
  },
}

export const contract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/iam/change-team-membership', status: 200 },
  actions,
  input: v.union([actions.grant.input, actions.revoke.input]),
  output,
} as const

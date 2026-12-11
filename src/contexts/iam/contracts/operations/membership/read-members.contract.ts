import * as v from 'valibot'
import { isOwnerAccountId, isTeamId } from '../../../../account/contracts/index.ts'

export const contract = {
  operationId: 'iam.membership.list',
  authentication: 'required',
  input: v.object({
    accountId: v.custom<string>(isOwnerAccountId),
    teamId: v.optional(v.custom<string>(isTeamId)),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      readOnly: v.optional(v.literal(true)),
      version: v.number(),
      members: v.array(v.string()),
      teams: v.array(v.object({ id: v.string(), name: v.string() })),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const

import * as v from 'valibot'
import { isOwnerAccountId, isTeamId } from './organization-account-selection.schema.ts'

export const readMembersContract = {
  operationId: 'iam.membership.list',
  authentication: 'required',
  input: v.object({
    accountId: v.custom<string>(isOwnerAccountId),
    teamId: v.optional(v.custom<string>(isTeamId)),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      membershipPublic: v.optional(v.boolean()),
      inheritedMembers: v.optional(
        v.array(v.object({ uid: v.string(), sources: v.array(v.string()) })),
      ),
      maintainers: v.optional(v.array(v.string())),
      canAssignRole: v.optional(v.boolean()),
      readOnly: v.optional(v.literal(true)),
      version: v.number(),
      members: v.array(v.string()),
      teams: v.array(v.object({ id: v.string(), name: v.string() })),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const

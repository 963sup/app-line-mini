import * as v from 'valibot'
import { isAccountId, isTeamId } from '../../account-selection.ts'

const account = v.object({
  id: v.string(),
  name: v.string(),
  kind: v.picklist(['User', 'Enterprise', 'Organization']),
  enterpriseId: v.optional(v.string()),
  canCreateEnterprise: v.optional(v.boolean()),
})
const team = v.object({
  id: v.string(),
  name: v.string(),
  ownerAccountId: v.string(),
  parentTeamId: v.optional(v.string()),
})

export const contract = {
  operationId: 'account.directory.listMine',
  authentication: 'required',
  http: { method: 'POST', path: '/api/account/list-my-accounts', status: 200 },
  input: v.pipe(
    v.object({
      accountId: v.optional(v.custom<string>(isAccountId)),
      teamId: v.optional(v.custom<string>(isTeamId)),
    }),
    v.check((input) => input.teamId === undefined || input.accountId !== undefined),
  ),
  output: v.union([
    v.object({ status: v.literal('ok'), accounts: v.array(account), teams: v.array(team) }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
  ]),
} as const

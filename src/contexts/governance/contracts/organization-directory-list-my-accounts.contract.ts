import * as v from 'valibot'
import { isAccountId, isTeamId } from './organization-account-selection.schema.ts'

const account = v.object({
  id: v.string(),
  name: v.string(),
  kind: v.picklist(['User', 'Enterprise', 'Organization']),
  enterpriseId: v.optional(v.string()),
  hasOrganizationMembership: v.optional(v.boolean()),
  viaEnterpriseTeam: v.optional(v.boolean()),
  teamCreationVersion: v.optional(v.number()),
  membersCanCreateTeams: v.optional(v.boolean()),
  canCreateEnterprise: v.optional(v.boolean()),
})
const team = v.object({
  id: v.string(),
  name: v.string(),
  description: v.optional(v.string()),
  notifications: v.optional(v.boolean()),
  reviews: v.optional(
    v.array(
      v.object({
        child: v.string(),
        parent: v.string(),
        childName: v.string(),
        parentName: v.string(),
        cancel: v.boolean(),
      }),
    ),
  ),
  candidates: v.optional(v.array(v.object({ id: v.string(), name: v.string() }))),
  maintainerVersion: v.optional(v.number()),
  ownerAccountId: v.string(),
  visible: v.optional(v.boolean()),
  parentTeamId: v.optional(v.string()),
})

export const listMyAccountsContract = {
  operationId: 'account.directory.listMine',
  authentication: 'required',
  http: { method: 'POST', path: '/api/account/list-my-accounts', status: 200 },
  input: v.pipe(
    v.unknown(),
    v.check((value) => !Array.isArray(value)),
    v.object({
      accountId: v.exactOptional(v.custom<string>(isAccountId)),
      teamId: v.exactOptional(v.custom<string>(isTeamId)),
    }),
    v.check((input) => input.teamId === undefined || input.accountId !== undefined),
  ),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      accounts: v.array(account),
      teams: v.array(team),
      listedNames: v.optional(v.array(v.string())),
    }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
  ]),
} as const

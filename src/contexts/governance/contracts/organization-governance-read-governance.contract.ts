import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { isOwnerAccountId } from './organization-account-selection.schema.ts'

const governedOrganization = v.object({
  id: v.string(),
  name: v.string(),
  version: v.number(),
  canEnter: v.boolean(),
  canManage: v.boolean(),
  linkedTeams: v.array(v.string()),
})

export const readGovernanceContract = {
  operationId: 'account.governance.read',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    accountId: v.custom<string>(isOwnerAccountId),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      kind: v.literal('Organization'),
      organizationOwners: v.array(v.string()),
      owners: v.array(v.string()),
    }),
    v.object({
      status: v.literal('ok'),
      kind: v.literal('Enterprise'),
      owners: v.array(v.string()),
      organizations: v.array(governedOrganization),
    }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
  ]),
} as const

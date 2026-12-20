import * as v from 'valibot'
import { repositoryRoles } from './repository-role.schema.ts'

/** The directory and activity projections disclose only fields present in the authorized source row. */
export const repositoryProjectionFields = {
  id: v.string(),
  name: v.string(),
  capabilities: v.optional(
    v.object({
      ownerSettings: v.boolean(),
      canWrite: v.boolean(),
      canManageAccess: v.boolean(),
      canMaintainSettings: v.boolean(),
    }),
  ),
  collaborationRole: v.optional(v.picklist(repositoryRoles)),
  address: v.optional(v.string()),
  addressRadiusMeters: v.optional(v.number()),
  additionalSites: v.optional(
    v.array(
      v.object({
        address: v.string(),
        addressCenter: v.string(),
        addressRadiusMeters: v.optional(v.number()),
      }),
    ),
  ),
  addressCenter: v.optional(v.string()),
  description: v.optional(v.string()),
  modifiedAt: v.optional(v.number()),
  viewGeneration: v.optional(v.string()),
  governanceVersion: v.optional(v.number()),
  summaryOnly: v.optional(v.literal(true)),
  visibility: v.optional(v.object({ visible: v.boolean(), version: v.number() })),
  archived: v.optional(v.literal(true)),
}

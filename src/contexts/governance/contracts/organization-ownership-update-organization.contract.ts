import * as v from 'valibot'
import { orgPath, organizationSettings, renameFields } from './organization-settings.schema.ts'

export const updateOrganizationContract = {
  operationId: 'organization.ownership.updateOrganization',
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/orgs/$org', status: 200 },
  input: v.pipe(
    v.strictObject({
      ...orgPath,
      ...renameFields,
      name: v.optional(renameFields.name),
      default_repository_permission: v.optional(v.picklist(['none', 'read', 'write', 'admin'])),
    }),
    v.check(
      (input) => (input.name !== undefined) !== (input.default_repository_permission !== undefined),
    ),
  ),
  output: organizationSettings,
} as const

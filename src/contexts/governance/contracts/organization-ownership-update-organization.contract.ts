import * as v from 'valibot'
import { orgPath, organizationSettings, renameFields } from './organization-settings.schema.ts'

export const updateOrganizationContract = {
  operationId: 'organization.ownership.updateOrganization',
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/orgs/$org', status: 200 },
  input: v.strictObject({ ...orgPath, ...renameFields }),
  output: organizationSettings,
} as const

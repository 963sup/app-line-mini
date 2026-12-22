import * as v from 'valibot'
import { orgPath, organizationSettings } from './organization-settings.schema.ts'

export const readOrganizationContract = {
  operationId: 'organization.ownership.readOrganization',
  authentication: 'required',
  http: { method: 'GET', path: '/api/orgs/$org', status: 200 },
  input: v.strictObject({ ...orgPath }),
  output: organizationSettings,
} as const

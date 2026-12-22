import { managementOutput } from './repository-manage-repository.contract.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { isOrganizationId } from '../../governance/contracts/organization-public.api.ts'

export const deleteRepositoryContract = {
  operationId: 'repository.repository.delete',
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/repos/$owner/$repo/', status: 204 },
  input: v.strictObject({
    action: v.literal('delete'),
    target: v.strictObject({
      id: resourceFieldSchema,
      organizationId: v.optional(v.custom<string>(isOrganizationId)),
      expectedVersion: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
    }),
  }),
  output: managementOutput,
} as const

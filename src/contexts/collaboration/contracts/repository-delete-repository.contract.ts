import { managementOutput, managementTarget } from './repository-manage-repository.contract.ts'
import * as v from 'valibot'

export const deleteRepositoryContract = {
  operationId: 'repository.repository.delete',
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/repos/$owner/$repo/', status: 204 },
  input: v.strictObject({
    action: v.literal('delete'),
    target: v.strictObject(managementTarget),
  }),
  output: managementOutput,
} as const

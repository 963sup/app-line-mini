import * as v from 'valibot'
import { branchSchema, failure, resource } from './repository-version-resource.schema.ts'

export const listBranchesContract = {
  operationId: 'repository.branch.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repositories/$ownerId/$repositoryId/branches', status: 200 },
  input: v.strictObject({ ...resource }),
  output: v.union([
    v.object({ status: v.literal('ok'), branches: v.array(branchSchema) }),
    failure,
  ]),
} as const

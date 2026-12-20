import * as v from 'valibot'
import { branchSchema, failure, ref, resource } from './repository-version-resource.schema.ts'

export const readBranchContract = {
  operationId: 'repository.branch.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/branches/$branch',
    status: 200,
  },
  input: v.strictObject({ ...resource, branch: ref }),
  output: v.union([v.object({ status: v.literal('ok'), branch: branchSchema }), failure]),
} as const

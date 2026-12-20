import * as v from 'valibot'
import { commitSchema, failure, ref, resource } from './repository-version-resource.schema.ts'

export const readCommitContract = {
  operationId: 'repository.commit.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/commits/$ref',
    status: 200,
  },
  input: v.strictObject({ ...resource, ref }),
  output: v.union([v.object({ status: v.literal('ok'), commit: commitSchema }), failure]),
} as const

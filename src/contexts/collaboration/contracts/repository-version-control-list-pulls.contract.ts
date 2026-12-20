import * as v from 'valibot'
import { failure, pullSchema, resource } from './repository-version-resource.schema.ts'

export const listPullsContract = {
  operationId: 'repository.pullRequest.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repositories/$ownerId/$repositoryId/pulls', status: 200 },
  input: v.strictObject({ ...resource }),
  output: v.union([v.object({ status: v.literal('ok'), pulls: v.array(pullSchema) }), failure]),
} as const

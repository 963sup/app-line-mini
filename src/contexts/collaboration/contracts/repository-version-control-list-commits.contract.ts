import * as v from 'valibot'
import { commitSchema, failure, ref, resource } from './repository-version-resource.schema.ts'

export const listCommitsContract = {
  operationId: 'repository.commit.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repositories/$ownerId/$repositoryId/commits', status: 200 },
  input: v.strictObject({ ...resource, ref: v.optional(ref) }),
  output: v.union([v.object({ status: v.literal('ok'), commits: v.array(commitSchema) }), failure]),
} as const

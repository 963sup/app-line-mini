import * as v from 'valibot'
import { changeSchema, failure, ref, resource } from './repository-version-resource.schema.ts'

export const compareCommitsContract = {
  operationId: 'repository.commit.compare',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/compare/$basehead',
    status: 200,
  },
  input: v.strictObject({ ...resource, basehead: ref }),
  output: v.union([v.object({ status: v.literal('ok'), changes: v.array(changeSchema) }), failure]),
} as const

import * as v from 'valibot'
import { failure, resource, tagSchema } from './repository-version-resource.schema.ts'

export const listTagsContract = {
  operationId: 'repository.tag.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repositories/$ownerId/$repositoryId/tags', status: 200 },
  input: v.strictObject({ ...resource }),
  output: v.union([v.object({ status: v.literal('ok'), tags: v.array(tagSchema) }), failure]),
} as const

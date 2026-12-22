import * as v from 'valibot'
import { failure, resource, pagination, tagSchema } from './repository-version-resource.schema.ts'

export const listTagsContract = {
  operationId: 'repository.tag.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/tags', status: 200 },
  input: v.strictObject({ ...resource, ...pagination }),
  output: v.union([v.array(tagSchema), failure]),
} as const

import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { check, text } from './repository-relation.schema.ts'

export const listStatusesContract = {
  operationId: 'repository.relation.listStatuses',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/commits/$ref/statuses', status: 200 },
  input: v.strictObject({ ...pagination, ref: text }),
  output: v.union([v.array(check), failure]),
} as const

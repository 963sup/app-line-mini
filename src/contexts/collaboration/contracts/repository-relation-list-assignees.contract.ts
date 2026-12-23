import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { publicUser } from './repository-projection-fields.schema.ts'

export const listAssigneesContract = {
  operationId: 'repository.relation.listAssignees',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/assignees', status: 200 },
  input: v.strictObject({ ...pagination }),
  output: v.union([v.array(publicUser), failure]),
} as const

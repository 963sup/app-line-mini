import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { activity } from './repository-relation.schema.ts'

export const listEventsContract = {
  operationId: 'repository.relation.listEvents',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/events', status: 200 },
  input: v.strictObject({ ...pagination }),
  output: v.union([v.array(activity), failure]),
} as const

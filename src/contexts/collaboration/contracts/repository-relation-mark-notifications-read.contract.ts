import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { date } from './repository-relation.schema.ts'

export const markNotificationsReadContract = {
  operationId: 'repository.relation.markNotificationsRead',
  authentication: 'required',
  allowEmptyBody: true,
  http: { method: 'PUT', path: '/api/repos/$owner/$repo/notifications', status: 205 },
  input: v.strictObject({ last_read_at: date }),
  output: v.union([v.object({ status: v.literal('ok') }), failure]),
} as const

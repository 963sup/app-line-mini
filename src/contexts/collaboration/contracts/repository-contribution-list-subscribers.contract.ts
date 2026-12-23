import * as v from 'valibot'
import { publicUser } from './repository-projection-fields.schema.ts'
import { failure, pagination, resource } from './repository-version-resource.schema.ts'

export const listSubscribersContract = {
  operationId: 'repository.contribution.listSubscribers',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/subscribers', status: 200 },
  input: v.strictObject({ ...resource, ...pagination }),
  output: v.union([v.array(publicUser), failure]),
} as const

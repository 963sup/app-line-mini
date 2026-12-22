import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { release } from './repository-relation.schema.ts'

export const listReleasesContract = {
  operationId: 'repository.relation.listReleases',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/releases', status: 200 },
  input: v.strictObject({ ...pagination }),
  output: v.union([v.array(release), failure]),
} as const

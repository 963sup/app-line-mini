import * as v from 'valibot'
import { publicUser } from './repository-projection-fields.schema.ts'
import { failure, pagination, resource } from './repository-version-resource.schema.ts'

export const listStargazersContract = {
  operationId: 'repository.contribution.listStargazers',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/stargazers', status: 200 },
  input: v.strictObject({ ...resource, ...pagination }),
  output: v.union([v.array(publicUser), failure]),
} as const

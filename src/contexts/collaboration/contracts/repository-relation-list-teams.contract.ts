import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { identifier } from './repository-relation.schema.ts'

export const listTeamsContract = {
  operationId: 'repository.relation.listTeams',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/teams', status: 200 },
  input: v.strictObject({ ...pagination }),
  output: v.union([
    v.array(
      v.object({ id: identifier, name: v.string(), permission: v.string(), node_id: v.string() }),
    ),
    failure,
  ]),
} as const

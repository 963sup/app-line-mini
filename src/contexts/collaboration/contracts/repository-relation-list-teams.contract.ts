import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { identifier } from './repository-relation.schema.ts'

const team = v.object({
  id: identifier,
  name: v.string(),
  permission: v.string(),
  node_id: v.string(),
  type: v.literal('organization'),
  description: v.nullable(v.string()),
  html_url: v.string(),
  url: v.string(),
  members_url: v.string(),
  repositories_url: v.string(),
  slug: v.string(),
})
export const listTeamsContract = {
  operationId: 'repository.relation.listTeams',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/teams', status: 200 },
  input: v.strictObject({ ...pagination }),
  output: v.union([v.array(v.object({ ...team.entries, parent: v.nullable(team) })), failure]),
} as const

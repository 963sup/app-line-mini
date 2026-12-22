import { milestoneResource } from './repository-issue.schema.ts'
import { failure, pagination, resource } from './repository-version-resource.schema.ts'
import * as v from 'valibot'

export const listMilestonesContract = {
  operationId: 'repository.milestone.listRepository',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/milestones', status: 200 },
  input: v.strictObject({
    ...resource,
    ...pagination,
    number: v.optional(
      v.pipe(v.string(), v.regex(/^[1-9][0-9]*$/), v.transform(Number), v.safeInteger()),
    ),
    state: v.optional(v.picklist(['open', 'closed', 'all']), 'open'),
    sort: v.optional(v.picklist(['due_on', 'completeness']), 'due_on'),
    direction: v.optional(v.picklist(['asc', 'desc']), 'asc'),
  }),
  output: v.union([v.array(milestoneResource), failure]),
} as const

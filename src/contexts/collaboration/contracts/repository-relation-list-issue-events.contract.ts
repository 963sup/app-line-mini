import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { issueEvent } from './repository-relation.schema.ts'

export const listIssueEventsContract = {
  operationId: 'repository.relation.listIssueEvents',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/issues/events', status: 200 },
  input: v.strictObject({ ...pagination }),
  output: v.union([v.array(issueEvent), failure]),
} as const

import * as v from 'valibot'
import { pagination } from './repository-version-resource.schema.ts'
import { issueQueryInput } from './repository-issue-operation-input.schema.ts'
import { issueListOutput } from './repository-issue.schema.ts'

const username = v.pipe(v.string(), v.maxLength(39), v.regex(/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/))
export const listIssuesContract = {
  operationId: 'repository.issue.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/issues/', status: 200 },
  input: v.strictObject({
    scope: issueQueryInput(false),
    ...pagination,
    milestone: v.optional(
      v.pipe(
        v.string(),
        v.regex(/^(?:[1-9][0-9]*|none|\*)$/),
        v.check(
          (value) => value === 'none' || value === '*' || Number.isSafeInteger(Number(value)),
        ),
      ),
    ),
    labels: v.optional(
      v.pipe(
        v.string(),
        v.transform((value) => value.split(',').map((name) => name.trim())),
        v.check((values) => values.every(Boolean)),
      ),
    ),
    creator: v.optional(username),
    mentioned: v.optional(username),
    assignee: v.optional(v.union([username, v.literal('*')])),
    state: v.optional(v.picklist(['all', 'open', 'closed']), 'open'),
    since: v.optional(v.pipe(v.string(), v.isoTimestamp())),
    sort: v.optional(v.picklist(['created', 'updated']), 'created'),
    direction: v.optional(v.picklist(['asc', 'desc']), 'desc'),
  }),
  output: issueListOutput,
} as const

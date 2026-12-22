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
    type: v.optional(v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(100))),
    issue_field_values: v.optional(
      v.pipe(
        v.string(),
        v.maxLength(4096),
        v.regex(/^[a-z0-9_-]{1,100}:[^,]+(?:,[a-z0-9_-]{1,100}:[^,]+)*$/),
      ),
    ),
    sort: v.optional(v.picklist(['created', 'updated', 'comments']), 'created'),
    direction: v.optional(v.picklist(['asc', 'desc']), 'desc'),
  }),
  output: issueListOutput,
} as const

export function matchesIssueFields(
  row: { issueType?: string; issueFields?: Array<{ field_id: string; value: string | number }> },
  query: { type?: string; issue_field_values?: string },
) {
  const { type, issue_field_values: filters } = query
  if (
    type &&
    !(type === 'none'
      ? !row.issueType
      : type === '*'
        ? Boolean(row.issueType)
        : row.issueType?.toLowerCase() === type.toLowerCase())
  )
    return false
  return (
    !filters ||
    filters.split(',').every((pair) => {
      const split = pair.indexOf(':')
      return row.issueFields?.some(
        (f) => f.field_id === pair.slice(0, split) && String(f.value) === pair.slice(split + 1),
      )
    })
  )
}

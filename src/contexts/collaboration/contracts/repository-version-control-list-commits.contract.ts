import { utcTimestamp as timestamp } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import {
  commitSchema,
  failure,
  pagination,
  ref,
  resource,
} from './repository-version-resource.schema.ts'

const login = v.optional(
  v.pipe(v.string(), v.maxLength(39), v.regex(/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/)),
)
export const listCommitsContract = {
  operationId: 'repository.commit.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/commits', status: 200 },
  input: v.strictObject({
    ...resource,
    ...pagination,
    sha: v.optional(ref),
    path: v.optional(ref),
    author: login,
    committer: login,
    since: timestamp,
    until: timestamp,
  }),
  output: v.union([v.array(commitSchema), failure]),
} as const

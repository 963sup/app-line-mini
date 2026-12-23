import * as v from 'valibot'
import {
  changeSchema,
  commitSchema,
  failure,
  pagination,
  ref,
  resource,
} from './repository-version-resource.schema.ts'

export const compareCommitsContract = {
  operationId: 'repository.commit.compare',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/compare/$basehead',
    status: 200,
  },
  input: v.strictObject({ ...resource, ...pagination, basehead: ref }),
  output: v.union([
    v.object({
      status: v.picklist(['identical', 'ahead', 'behind', 'diverged']),
      base_commit: commitSchema,
      merge_base_commit: commitSchema,
      ahead_by: v.pipe(v.number(), v.safeInteger()),
      behind_by: v.pipe(v.number(), v.safeInteger()),
      url: v.string(),
      html_url: v.string(),
      permalink_url: v.string(),
      diff_url: v.string(),
      patch_url: v.string(),
      commits: v.array(commitSchema),
      total_commits: v.pipe(v.number(), v.safeInteger()),
      files: v.optional(v.array(changeSchema)),
    }),
    failure,
  ]),
} as const

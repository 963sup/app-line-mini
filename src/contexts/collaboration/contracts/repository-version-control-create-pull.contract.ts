import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'
import { isValidBranchName } from '../domain/repository-version-control-branch.entity.ts'
import { pullEdit, pullReceipt, versionWrite } from './repository-version-resource.schema.ts'

export const createPullContract = {
  operationId: 'repository.pullRequest.create',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/pulls', status: 201 },
  input: v.pipe(
    v.strictObject({
      ...versionWrite,
      ...pullEdit,
      title: v.optional(pullEdit.title),
      issue: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))),
      base: v.pipe(v.string(), v.check(isValidBranchName)),
      expectedBaseCommitId: resourceFieldSchema,
      head: v.pipe(
        v.string(),
        v.maxLength(168),
        v.transform((value) => {
          const separator = value.indexOf(':')
          return {
            owner: separator < 0 ? undefined : value.slice(0, separator),
            branch: value.slice(separator + 1),
          }
        }),
        v.check(
          ({ owner, branch }) =>
            (owner === undefined || /^[a-zA-Z0-9-]{1,39}$/.test(owner)) &&
            isValidBranchName(branch),
        ),
      ),
      head_repo: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(100))),
      expectedHeadCommitId: resourceFieldSchema,
    }),
    v.check((x) =>
      x.issue === undefined ? x.title !== undefined : x.title === undefined && x.body === undefined,
    ),
    v.check((x) => x.head_repo === undefined || x.head.owner !== undefined),
  ),
  output: pullReceipt,
} as const

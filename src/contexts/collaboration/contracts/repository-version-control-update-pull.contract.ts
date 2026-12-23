import { isValidBranchName } from '../domain/repository-version-control-branch.entity.ts'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { pullEdit, pullReceipt, versionWrite } from './repository-version-resource.schema.ts'

export const updatePullContract = {
  operationId: 'repository.pullRequest.update',
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/repos/$owner/$repo/pulls/$pull_number', status: 200 },
  input: v.pipe(
    v.strictObject({
      ...versionWrite,
      ...pullEdit,
      state: v.optional(v.picklist(['open', 'closed'])),
      base: v.optional(v.pipe(v.string(), v.check(isValidBranchName))),
      expectedBaseCommitId: v.optional(resourceFieldSchema),
      expectedHeadCommitId: v.optional(resourceFieldSchema),
      title: v.optional(pullEdit.title),
      pull_number: v.pipe(
        v.string(),
        v.regex(/^[1-9][0-9]*$/),
        v.transform(Number),
        v.safeInteger(),
      ),
      expectedRevision: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    }),
    v.check((x) => {
      const editing =
        x.maintainer_can_modify !== undefined ||
        x.title !== undefined ||
        x.body !== undefined ||
        x.draft !== undefined
      if (x.state === 'open')
        return (
          !editing && x.expectedBaseCommitId !== undefined && x.expectedHeadCommitId !== undefined
        )
      return (
        x.expectedBaseCommitId === undefined &&
        x.expectedHeadCommitId === undefined &&
        (x.state === 'closed' ? !editing : editing)
      )
    }),
  ),
  output: pullReceipt,
} as const

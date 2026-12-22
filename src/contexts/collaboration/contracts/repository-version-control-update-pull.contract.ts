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
      title: v.optional(pullEdit.title),
      pull_number: v.pipe(
        v.string(),
        v.regex(/^[1-9][0-9]*$/),
        v.transform(Number),
        v.safeInteger(),
      ),
      expectedRevision: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    }),
    v.check(
      (x) =>
        x.maintainer_can_modify !== undefined ||
        x.title !== undefined ||
        x.body !== undefined ||
        x.draft !== undefined,
    ),
  ),
  output: pullReceipt,
} as const

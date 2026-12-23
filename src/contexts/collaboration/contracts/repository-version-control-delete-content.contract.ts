import * as v from 'valibot'
import { manageVersionControlContract } from './repository-version-control-manage-version-control.contract.ts'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'
import { contentAttribution, documentReceipt } from './repository-version-resource.schema.ts'

const push = manageVersionControlContract.actions.push.input
export const deleteContentContract = {
  operationId: 'repository.versionContent.delete',
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/repos/$owner/$repo/contents/$path', status: 200 },
  input: v.strictObject({
    ...contentAttribution,
    sha: v.optional(resourceFieldSchema),
    ...v.omit(push, ['action', 'content', 'format']).entries,
    expectedHeadCommitId: resourceFieldSchema,
  }),
  output: documentReceipt,
} as const

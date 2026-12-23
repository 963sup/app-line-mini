import * as v from 'valibot'
import { manageVersionControlContract } from './repository-version-control-manage-version-control.contract.ts'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'
import { contentAttribution, documentReceipt } from './repository-version-resource.schema.ts'

const push = manageVersionControlContract.actions.push.input
export const putContentContract = {
  operationId: 'repository.versionContent.put',
  authentication: 'required',
  http: { method: 'PUT', path: '/api/repos/$owner/$repo/contents/$path', status: 200 },
  input: v.strictObject({
    ...contentAttribution,
    sha: v.optional(resourceFieldSchema),
    ...v.omit(push, ['action']).entries,
    content: v.string(),
  }),
  output: documentReceipt,
} as const

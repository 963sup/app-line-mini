import * as v from 'valibot'
import {
  branchSchema,
  commitSchema,
  failure,
  ref,
  resource,
} from './repository-version-resource.schema.ts'

export const readBranchContract = {
  operationId: 'repository.branch.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/branches/$branch',
    status: 200,
  },
  input: v.strictObject({ ...resource, branch: ref }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      branch: branchSchema,
      name: v.string(),
      protected: v.boolean(),
      protection_url: v.string(),
      commit: commitSchema,
      protection: v.object({ enabled: v.boolean(), url: v.string() }),
      _links: v.object({ self: v.string(), html: v.string() }),
    }),
    failure,
  ]),
} as const

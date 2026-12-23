import * as v from 'valibot'
import {
  changeSchema,
  commitDetail,
  failure,
  pagination,
  ref,
  resource,
  revisionFields,
} from './repository-version-resource.schema.ts'

export const readCommitContract = {
  operationId: 'repository.commit.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/commits/$ref',
    status: 200,
  },
  input: v.strictObject({ ...resource, ...pagination, ref }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      ...revisionFields,
      commit: commitDetail,
      files: v.array(changeSchema),
    }),
    failure,
  ]),
} as const

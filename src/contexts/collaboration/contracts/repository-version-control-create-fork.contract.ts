import {
  repositoryDetailFields,
  repositoryIdentityFields,
} from './repository-projection-fields.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'
import { isValidBranchName } from '../domain/repository-version-control-branch.entity.ts'
import { failure, versionWrite } from './repository-version-resource.schema.ts'

export const createForkContract = {
  operationId: 'repository.fork.create',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/forks', status: 202 },
  input: v.strictObject({
    ...versionWrite,
    organization: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(39))),
    default_branch_only: v.optional(v.literal(true)),
    branch: v.pipe(v.string(), v.check(isValidBranchName)),
    expectedHeadCommitId: resourceFieldSchema,
    name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(512)),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      ...repositoryIdentityFields,
      ...repositoryDetailFields,
      repositoryId: v.pipe(v.string(), v.uuid()),
      id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500), v.uuid()),
      node_id: v.string(),
      name: v.string(),
      fork: v.literal(true),
      private: v.boolean(),
      default_branch: v.string(),
    }),
    failure,
  ]),
} as const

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
    default_branch_only: v.optional(v.literal(true)),
    branch: v.pipe(v.string(), v.check(isValidBranchName)),
    expectedHeadCommitId: resourceFieldSchema,
    name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(512)),
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), repositoryId: v.pipe(v.string(), v.uuid()) }),
    failure,
  ]),
} as const

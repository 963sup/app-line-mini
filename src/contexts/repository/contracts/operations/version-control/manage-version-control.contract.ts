import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'
import { validBranchName } from '../../../domain/branches/branch.ts'

const repositoryId = v.pipe(v.string(), v.uuid())
const branch = v.pipe(v.string(), v.check(validBranchName))
const scope = { subject: id, ownerId: id, repositoryId, requestId: v.pipe(v.string(), v.uuid()) }
const title = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200))

/** Every write is a bounded, individually named repository intent. */
const actions = {
  initialize: {
    operationId: 'repository.versionControl.initialize',
    input: v.strictObject({ ...scope, action: v.literal('initialize') }),
  },
  'create-branch': {
    operationId: 'repository.branch.create',
    input: v.strictObject({
      ...scope,
      action: v.literal('create-branch'),
      name: branch,
      sourceBranch: branch,
      expectedHeadCommitId: id,
    }),
  },
  push: {
    operationId: 'repository.branch.push',
    input: v.strictObject({
      ...scope,
      action: v.literal('push'),
      branch,
      expectedHeadCommitId: id,
      message: title,
      resourceId: v.pipe(v.string(), v.regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/)),
      content: v.nullable(v.pipe(v.string(), v.maxLength(2048))),
    }),
  },
  fork: {
    operationId: 'repository.fork.create',
    input: v.strictObject({
      ...scope,
      action: v.literal('fork'),
      branch,
      expectedHeadCommitId: id,
      name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(512)),
    }),
  },
  'create-pull': {
    operationId: 'repository.pullRequest.create',
    input: v.strictObject({
      ...scope,
      action: v.literal('create-pull'),
      baseBranch: branch,
      expectedBaseCommitId: id,
      headRepositoryId: repositoryId,
      headOwnerId: id,
      headBranch: branch,
      expectedHeadCommitId: id,
      title,
    }),
  },
  'close-pull': {
    operationId: 'repository.pullRequest.close',
    input: v.strictObject({
      ...scope,
      action: v.literal('close-pull'),
      number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    }),
  },
  'merge-pull': {
    operationId: 'repository.pullRequest.merge',
    input: v.strictObject({
      ...scope,
      action: v.literal('merge-pull'),
      number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    }),
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [
    actions.initialize.input,
    actions['create-branch'].input,
    actions.push.input,
    actions.fork.input,
    actions['create-pull'].input,
    actions['close-pull'].input,
    actions['merge-pull'].input,
  ]),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      commitId: v.optional(id),
      repositoryId: v.optional(repositoryId),
      number: v.optional(v.number()),
    }),
    v.object({
      status: v.picklist([
        'not-found',
        'forbidden',
        'conflict',
        'invalid',
        'limit',
        'unauthenticated',
      ]),
    }),
  ]),
} as const

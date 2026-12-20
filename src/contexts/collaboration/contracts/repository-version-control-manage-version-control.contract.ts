import * as v from 'valibot'
import { dataFormats } from '../domain/repository-version-control-data-document.entity.ts'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { isValidBranchName } from '../domain/repository-version-control-branch.entity.ts'

const repositoryId = v.pipe(v.string(), v.uuid())
const branch = v.pipe(v.string(), v.check(isValidBranchName))
const scope = {
  subject: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  repositoryId,
  requestId: v.pipe(v.string(), v.uuid()),
}
const title = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200))

/** Every write is a bounded, individually named repository intent. */
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const pullNumber = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const actions = {
  'set-topics': {
    operationId: 'repository.repository.setTopics',
    input: v.strictObject({
      ...scope,
      action: v.literal('set-topics'),
      topics: v.pipe(v.array(v.pipe(v.string(), v.maxLength(50))), v.maxLength(20)),
      expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    }),
  },
  'set-properties': {
    operationId: 'repository.repository.setProperties',
    input: v.strictObject({
      ...scope,
      action: v.literal('set-properties'),
      properties: v.pipe(
        v.array(
          v.object({
            name: v.pipe(v.string(), v.maxLength(64)),
            value: v.pipe(v.string(), v.maxLength(512)),
          }),
        ),
        v.maxLength(20),
      ),
      expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    }),
  },
  'set-template': {
    operationId: 'repository.repository.setTemplate',
    input: v.strictObject({
      ...scope,
      action: v.literal('set-template'),
      enabled: v.boolean(),
      expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    }),
  },
  'generate-template': {
    operationId: 'repository.repository.generate',
    input: v.strictObject({
      ...scope,
      action: v.literal('generate-template'),
      name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(512)),
      expectedHeadCommitId: resourceFieldSchema,
      expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    }),
  },
  'request-review': {
    operationId: 'repository.pullRequest.requestReview',
    input: v.strictObject({
      ...scope,
      action: v.literal('request-review'),
      number: pullNumber,
      expectedRevision: revision,
      reviewerId: resourceFieldSchema,
    }),
  },
  'remove-review-request': {
    operationId: 'repository.pullRequest.removeReviewRequest',
    input: v.strictObject({
      ...scope,
      action: v.literal('remove-review-request'),
      number: pullNumber,
      expectedRevision: revision,
      reviewerId: resourceFieldSchema,
    }),
  },
  'submit-review': {
    operationId: 'repository.pullRequest.submitReview',
    input: v.strictObject({
      ...scope,
      action: v.literal('submit-review'),
      number: pullNumber,
      expectedRevision: revision,
      verdict: v.picklist(['approved', 'changes-requested', 'commented']),
      body: v.pipe(v.string(), v.maxLength(2048)),
    }),
  },
  'dismiss-review': {
    operationId: 'repository.pullRequest.dismissReview',
    input: v.strictObject({
      ...scope,
      action: v.literal('dismiss-review'),
      number: pullNumber,
      expectedRevision: revision,
      reviewId: resourceFieldSchema,
    }),
  },
  'comment-pull': {
    operationId: 'repository.pullRequest.comment',
    input: v.strictObject({
      ...scope,
      action: v.literal('comment-pull'),
      number: pullNumber,
      expectedRevision: revision,
      body: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2048)),
      resourceId: v.optional(resourceFieldSchema),
    }),
  },
  'update-pull': {
    operationId: 'repository.pullRequest.update',
    input: v.strictObject({
      ...scope,
      action: v.literal('update-pull'),
      number: pullNumber,
      expectedRevision: revision,
      title,
      body: v.pipe(v.string(), v.maxLength(2048)),
      draft: v.boolean(),
    }),
  },
  'reopen-pull': {
    operationId: 'repository.pullRequest.reopen',
    input: v.strictObject({
      ...scope,
      action: v.literal('reopen-pull'),
      number: pullNumber,
      expectedRevision: revision,
      expectedBaseCommitId: resourceFieldSchema,
      expectedHeadCommitId: resourceFieldSchema,
    }),
  },
  'refresh-pull': {
    operationId: 'repository.pullRequest.refresh',
    input: v.strictObject({
      ...scope,
      action: v.literal('refresh-pull'),
      number: pullNumber,
      expectedRevision: revision,
      expectedBaseCommitId: resourceFieldSchema,
      expectedHeadCommitId: resourceFieldSchema,
    }),
  },
  'update-pull-branch': {
    operationId: 'repository.pullRequest.updateBranch',
    input: v.strictObject({
      ...scope,
      action: v.literal('update-pull-branch'),
      number: pullNumber,
      expectedRevision: revision,
      expectedBaseCommitId: resourceFieldSchema,
      expectedHeadCommitId: resourceFieldSchema,
    }),
  },
  'rename-branch': {
    operationId: 'repository.branch.rename',
    input: v.strictObject({
      ...scope,
      action: v.literal('rename-branch'),
      name: branch,
      branch,
      expectedHeadCommitId: resourceFieldSchema,
    }),
  },
  'delete-branch': {
    operationId: 'repository.branch.delete',
    input: v.strictObject({
      ...scope,
      action: v.literal('delete-branch'),
      branch,
      expectedHeadCommitId: resourceFieldSchema,
    }),
  },
  'set-default-branch': {
    operationId: 'repository.branch.setDefault',
    input: v.strictObject({
      ...scope,
      action: v.literal('set-default-branch'),
      branch,
      expectedHeadCommitId: resourceFieldSchema,
    }),
  },
  'protect-branch': {
    operationId: 'repository.branch.setProtection',
    input: v.strictObject({
      ...scope,
      action: v.literal('protect-branch'),
      branch,
      expectedHeadCommitId: resourceFieldSchema,
      protected: v.boolean(),
    }),
  },
  'create-tag': {
    operationId: 'repository.tag.create',
    input: v.strictObject({
      ...scope,
      action: v.literal('create-tag'),
      name: branch,
      commitId: resourceFieldSchema,
    }),
  },
  'delete-tag': {
    operationId: 'repository.tag.delete',
    input: v.strictObject({
      ...scope,
      action: v.literal('delete-tag'),
      name: branch,
      expectedCommitId: resourceFieldSchema,
    }),
  },
  'sync-fork': {
    operationId: 'repository.fork.sync',
    input: v.strictObject({
      ...scope,
      action: v.literal('sync-fork'),
      branch,
      expectedHeadCommitId: resourceFieldSchema,
      upstreamBranch: branch,
      expectedUpstreamHeadCommitId: resourceFieldSchema,
    }),
  },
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
      expectedHeadCommitId: resourceFieldSchema,
    }),
  },
  push: {
    operationId: 'repository.branch.push',
    input: v.strictObject({
      ...scope,
      action: v.literal('push'),
      branch,
      expectedHeadCommitId: v.nullable(resourceFieldSchema),
      message: title,
      resourceId: v.pipe(v.string(), v.regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/)),
      format: v.optional(v.picklist(dataFormats)),
      content: v.nullable(v.string()),
    }),
  },
  fork: {
    operationId: 'repository.fork.create',
    input: v.strictObject({
      ...scope,
      action: v.literal('fork'),
      branch,
      expectedHeadCommitId: resourceFieldSchema,
      name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(512)),
    }),
  },
  'create-pull': {
    operationId: 'repository.pullRequest.create',
    input: v.strictObject({
      ...scope,
      action: v.literal('create-pull'),
      baseBranch: branch,
      expectedBaseCommitId: resourceFieldSchema,
      headRepositoryId: repositoryId,
      headOwnerId: resourceFieldSchema,
      headBranch: branch,
      expectedHeadCommitId: resourceFieldSchema,
      title,
      body: v.optional(v.pipe(v.string(), v.maxLength(2048))),
      draft: v.optional(v.boolean()),
    }),
  },
  'close-pull': {
    operationId: 'repository.pullRequest.close',
    input: v.strictObject({
      ...scope,
      action: v.literal('close-pull'),
      number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
      expectedRevision: v.optional(revision),
    }),
  },
  'merge-pull': {
    operationId: 'repository.pullRequest.merge',
    input: v.strictObject({
      ...scope,
      action: v.literal('merge-pull'),
      number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
      expectedRevision: v.optional(revision),
    }),
  },
}

export const manageVersionControlContract = {
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repositories/$ownerId/$repositoryId/version-control',
    status: 200,
  },
  actions,
  input: v.variant('action', [
    actions.initialize.input,
    actions['set-topics'].input,
    actions['set-properties'].input,
    actions['set-template'].input,
    actions['generate-template'].input,
    actions['request-review'].input,
    actions['remove-review-request'].input,
    actions['submit-review'].input,
    actions['dismiss-review'].input,
    actions['comment-pull'].input,
    actions['update-pull'].input,
    actions['reopen-pull'].input,
    actions['refresh-pull'].input,
    actions['update-pull-branch'].input,
    actions['rename-branch'].input,
    actions['delete-branch'].input,
    actions['set-default-branch'].input,
    actions['protect-branch'].input,
    actions['create-tag'].input,
    actions['delete-tag'].input,
    actions['sync-fork'].input,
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
      commitId: v.optional(resourceFieldSchema),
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

import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

const branch = v.object({
  repositoryId: id,
  rootRepositoryId: id,
  name: id,
  headCommitId: id,
  createdBy: id,
  createdAt: v.number(),
})
const entryFields = { resourceId: id, sourceRepositoryId: id, revisionId: id }
const entry = v.union([
  v.object({ ...entryFields, kind: v.picklist(['file', 'wiki']) }),
  v.object({ ...entryFields, kind: v.literal('data'), content: v.string() }),
])
const commit = v.object({
  id,
  repositoryId: id,
  rootRepositoryId: id,
  parentId: v.nullable(id),
  authorId: id,
  committedAt: v.number(),
  message: v.string(),
  snapshot: v.array(entry),
})
const endpoint = v.object({ repositoryId: id, name: id, headCommitId: id })
const pullFields = {
  id,
  number: v.number(),
  repositoryId: id,
  rootRepositoryId: id,
  title: v.string(),
  authorId: id,
  createdAt: v.number(),
  base: endpoint,
  head: endpoint,
}
const request = v.variant('state', [
  v.object({ ...pullFields, state: v.literal('open') }),
  v.object({ ...pullFields, state: v.literal('closed'), closedBy: id, closedAt: v.number() }),
  v.object({
    ...pullFields,
    state: v.literal('merged'),
    mergedBy: id,
    mergedAt: v.number(),
    mergeCommitId: id,
  }),
])
const change = v.variant('kind', [
  v.object({ kind: v.literal('added'), after: entry }),
  v.object({ kind: v.literal('removed'), before: entry }),
  v.object({ kind: v.literal('modified'), before: entry, after: entry }),
])

/** Bounded, authorized version workspace projection for the branch/history/review UI. */
export const contract = {
  operationId: 'repository.versionControl.read',
  authentication: 'required',
  input: v.strictObject({ subject: id, ownerId: id, repositoryId: v.pipe(v.string(), v.uuid()) }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      observedAt: v.number(),
      canWrite: v.boolean(),
      canFork: v.boolean(),
      defaultBranch: v.nullable(id),
      branches: v.array(branch),
      commits: v.array(commit),
      pulls: v.array(v.object({ request, changes: v.array(change), mergeable: v.boolean() })),
      forks: v.array(
        v.object({
          repositoryId: id,
          ownerId: id,
          name: id,
          createdAt: v.number(),
          updatedAt: v.number(),
        }),
      ),
      upstream: v.optional(v.object({ repositoryId: id, ownerId: id })),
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

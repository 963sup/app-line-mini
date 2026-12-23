import { repositoryPaths } from './repository-projection.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

import {
  branch,
  change,
  commit,
  entry,
  request,
} from './repository-version-control-read-version-control.contract.ts'

export const resource = { ownerId: resourceFieldSchema, repositoryId: v.pipe(v.string(), v.uuid()) }
export const ref = resourceFieldSchema
export const failure = v.object({
  message: v.string(),
  status: v.picklist(['not-found', 'forbidden', 'conflict', 'invalid', 'limit', 'unauthenticated']),
})
export const branchSchema = branch
export const commitSchema = commit
export const contentSchema = entry
export const pullSchema = v.object({
  request,
  changes: v.array(change),
  mergeable: v.boolean(),
  currentBaseCommitId: v.optional(resourceFieldSchema),
  currentHeadCommitId: v.optional(resourceFieldSchema),
})
export const tagSchema = v.object({
  name: resourceFieldSchema,
  commitId: resourceFieldSchema,
  createdBy: resourceFieldSchema,
  createdAt: v.number(),
})
export const forkSchema = v.object({
  id: resourceFieldSchema,
  fork: v.literal(true),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
  repositoryId: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  name: resourceFieldSchema,
  createdAt: v.number(),
  updatedAt: v.number(),
})
export const changeSchema = change

const positive = v.pipe(v.string(), v.regex(/^[1-9][0-9]*$/), v.transform(Number), v.safeInteger())
export const pagination = {
  page: v.optional(positive, '1'),
  per_page: v.optional(v.pipe(positive, v.maxValue(100)), '30'),
}

export const versionWrite = {
  ...resource,
  subject: resourceFieldSchema,
  requestId: v.pipe(v.string(), v.uuid()),
}
export const pullEdit = {
  maintainer_can_modify: v.optional(v.boolean()),
  title: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200)),
  body: v.optional(v.pipe(v.string(), v.maxLength(2048))),
  draft: v.optional(v.boolean()),
}
export const pullReceipt = v.union([
  v.object({ status: v.literal('ok'), number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)) }),
  failure,
])

export const documentReceipt = v.union([
  v.object({
    status: v.literal('ok'),
    commitId: resourceFieldSchema,
    content: v.nullable(
      v.object({
        type: v.literal('file'),
        name: v.string(),
        path: v.string(),
        sha: resourceFieldSchema,
        size: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
        url: v.string(),
      }),
    ),
    commit: v.object({ sha: resourceFieldSchema, url: v.string() }),
  }),
  failure,
])
export function contentReceipt(
  route: { owner: string; repo: string; path: string },
  commitId: string,
  content: string | null,
) {
  const { url } = repositoryPaths(route.owner, route.repo)
  const revision = encodeURIComponent(commitId)
  return {
    status: 'ok' as const,
    commitId,
    commit: { sha: commitId, url: url + '/commits/' + revision },
    content:
      content === null
        ? null
        : {
            type: 'file' as const,
            name: route.path,
            path: route.path,
            sha: commitId,
            size: new TextEncoder().encode(content).length,
            url: url + '/contents/' + encodeURIComponent(route.path) + '?ref=' + revision,
          },
  }
}

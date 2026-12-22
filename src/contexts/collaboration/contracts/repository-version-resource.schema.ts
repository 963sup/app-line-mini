import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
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

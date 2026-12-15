import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'
import { branch, change, commit, entry, request } from './read-version-control.contract.ts'

export const resource = { ownerId: id, repositoryId: v.pipe(v.string(), v.uuid()) }
export const ref = id
export const failure = v.object({
  status: v.picklist(['not-found', 'forbidden', 'conflict', 'invalid', 'limit', 'unauthenticated']),
})
export const branchSchema = branch
export const commitSchema = commit
export const contentSchema = entry
export const pullSchema = v.object({
  request,
  changes: v.array(change),
  mergeable: v.boolean(),
  currentBaseCommitId: v.optional(id),
  currentHeadCommitId: v.optional(id),
})
export const tagSchema = v.object({ name: id, commitId: id, createdBy: id, createdAt: v.number() })
export const forkSchema = v.object({
  repositoryId: id,
  ownerId: id,
  name: id,
  createdAt: v.number(),
  updatedAt: v.number(),
})
export const propertySchema = v.object({ name: v.string(), value: v.string() })
export const changeSchema = change

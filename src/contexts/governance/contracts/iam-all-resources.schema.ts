import * as v from 'valibot'
import { projectHit, repositoryHit } from './iam-resource-hit.schema.ts'

const resourceView = v.object({
  kind: v.picklist(['repository', 'project', 'issue', 'discussion']),
  ownerId: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(512))),
  assigned: v.optional(v.literal(true)),
  state: v.optional(v.picklist(['open', 'closed'])),
})
export type ResourceView = v.InferOutput<typeof resourceView>

const content = {
  id: v.string(),
  ownerId: v.string(),
  repositoryId: v.string(),
  repositoryName: v.string(),
  closed: v.boolean(),
  number: v.number(),
  title: v.string(),
}
export const globalResource = v.variant('kind', [
  repositoryHit,
  projectHit,
  v.object({ ...content, kind: v.literal('issue') }),
  v.object({ ...content, kind: v.literal('discussion') }),
])
export type GlobalResource = v.InferOutput<typeof globalResource>

export const resourcePageInput = v.object({
  ...resourceView.entries,
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(512)),
  cursor: v.optional(v.pipe(v.string(), v.maxLength(8192))),
})
export type ResourcePageInput = v.InferOutput<typeof resourcePageInput>

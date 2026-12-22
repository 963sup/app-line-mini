import { isResourceSegment } from '../../../core/resource/resource-input.core.ts'
import * as v from 'valibot'

const resourceSegmentSchema = v.custom<string>(isResourceSegment)

const id = v.pipe(v.string(), v.uuid())
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(120))
const filename = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty(),
  v.maxLength(120),
  v.regex(/^[^/\\\r\n]+$/),
)
const content = v.pipe(
  v.string(),
  v.check((value) => value.trim().length > 0 && new TextEncoder().encode(value).length <= 12_000),
)
export const fields = { title, filename, content, public: v.boolean() }
const edit = { id, revision: v.pipe(v.number(), v.integer(), v.minValue(1)) }
export const inputs = {
  list: v.object({ action: v.literal('list'), owner: v.optional(resourceSegmentSchema) }),
  create: v.object({
    action: v.literal('create'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    ...fields,
  }),
  edit: v.object({
    action: v.literal('edit'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    ...edit,
    ...fields,
  }),
  delete: v.object({
    action: v.literal('delete'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    ...edit,
  }),
}
export const schema = v.variant('action', [inputs.list, inputs.create, inputs.edit, inputs.delete])
export type GistCommand = v.InferOutput<typeof schema>
export type { Gist } from '../domain/gist-publication-gist.aggregate.ts'

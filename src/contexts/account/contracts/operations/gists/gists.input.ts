import * as v from 'valibot'

const id = v.pipe(v.string(), v.uuid())
const owner = v.pipe(
  v.string(),
  v.regex(/^[^/]{1,128}$/),
  v.check((value) => value !== '.' && value !== '..'),
)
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
export const schema = v.variant('action', [
  v.object({ action: v.literal('list'), owner: v.optional(owner) }),
  v.object({
    action: v.literal('create'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    ...fields,
  }),
  v.object({
    action: v.literal('edit'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    ...edit,
    ...fields,
  }),
  v.object({
    action: v.literal('delete'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    ...edit,
  }),
])
export const parseGists = (input: unknown) => v.parse(schema, input)
export type GistCommand = v.InferOutput<typeof schema>
export type { Gist } from '../../../domain/gist/gist.ts'

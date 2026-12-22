import * as v from 'valibot'
import { isAsciiResourceId } from '../../../core/resource/resource-input.core.ts'
import { resourceFieldSchema } from './project-resource-fields.schema.ts'

const positive = v.pipe(v.string(), v.regex(/^[1-9][0-9]*$/), v.transform(Number), v.safeInteger())
const owner = { login: resourceFieldSchema, expectedSubject: v.optional(resourceFieldSchema) }
const project = { ...owner, project_number: positive }
const failure = v.object({
  status: v.picklist(['invalid', 'not-found', 'unauthenticated', 'forbidden', 'conflict']),
  message: v.string(),
})
export const projectDirectoryInput = v.pipe(
  v.strictObject({
    ...owner,
    q: v.optional(v.picklist(['is:open', 'is:closed'])),
    before: v.optional(positive),
    after: v.optional(positive),
    per_page: v.optional(v.pipe(positive, v.maxValue(100)), '30'),
  }),
  v.check((x) => x.before === undefined || x.after === undefined),
)
export const projectDirectoryOutput = v.union([
  v.array(
    v.object({
      id: v.string(),
      title: v.string(),
      number: v.pipe(v.number(), v.safeInteger()),
      public: v.boolean(),
      closed: v.boolean(),
    }),
  ),
  failure,
])
const id = v.custom<string>(isAsciiResourceId)
export const projectInclusionInput = v.union([
  v.strictObject({ ...project, type: v.literal('Issue'), id }),
  v.strictObject({
    ...project,
    type: v.literal('Issue'),
    owner: resourceFieldSchema,
    repo: resourceFieldSchema,
    number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  }),
])
export const projectInclusionOutput = v.union([v.object({ status: v.literal('ok'), id }), failure])
export const projectRemovalInput = v.strictObject({ ...project, item_id: id })
export const projectRemovalOutput = v.union([v.object({ status: v.literal('ok') }), failure])

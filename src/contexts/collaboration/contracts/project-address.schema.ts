import { membershipSchemas } from '../../governance/contracts/organization-public.api.ts'
import * as v from 'valibot'
import { isAsciiResourceId } from '../../../core/resource/resource-input.core.ts'
import { resourceFieldSchema } from './project-resource-fields.schema.ts'

const { publicUser } = membershipSchemas()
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
      id: v.pipe(
        v.string(),
        v.nonEmpty(),
        v.maxLength(1500),
        v.check((value) => value.trim().length > 0),
      ),
      node_id: v.string(),
      owner: v.object({
        ...publicUser.entries,
        id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
        login: v.string(),
        type: v.picklist(['Organization', 'User']),
      }),
      creator: publicUser,
      description: v.nullable(v.string()),
      short_description: v.nullable(v.string()),
      deleted_at: v.nullable(v.string()),
      deleted_by: v.nullable(publicUser),
      closed_at: v.nullable(v.string()),
      created_at: v.string(),
      updated_at: v.string(),
      title: v.string(),
      number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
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
const fieldKey = v.pipe(v.string(), v.regex(/^[a-z0-9-]{1,128}$/i))
const selection = v.optional(
  v.pipe(
    v.string(),
    v.transform((x) => x.split(',')),
    v.array(fieldKey),
    v.maxLength(100),
  ),
)
export const projectItemsInput = v.pipe(
  v.strictObject({
    ...project,
    fields: selection,
    after: v.optional(id),
    before: v.optional(id),
    q: v.optional(v.pipe(v.string(), v.maxLength(256))),
    per_page: v.optional(v.pipe(positive, v.maxValue(100)), '30'),
  }),
  v.check((x) => !x.before || !x.after),
)
export const projectItemInput = v.strictObject({ ...project, item_id: id, fields: selection })
export const projectPatchInput = v.strictObject({
  ...project,
  item_id: id,
  fields: v.pipe(
    v.array(
      v.strictObject({
        id: fieldKey,
        value: v.nullable(v.union([v.pipe(v.string(), v.maxLength(512)), v.number()])),
      }),
    ),
    v.minLength(1),
    v.maxLength(100),
    v.check((xs) => new Set(xs.map((x) => x.id)).size === xs.length),
  ),
})
const item = v.object({
  id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  content_type: v.picklist(['Issue', 'DraftIssue']),
  created_at: v.string(),
  updated_at: v.string(),
  archived_at: v.nullable(v.string()),
  fields: v.array(
    v.object({ id: v.string(), value: v.nullable(v.union([v.string(), v.number()])) }),
  ),
})
export const projectItemsOutput = v.union([v.array(item), failure])
export const projectInclusionOutput = v.union([
  v.object({ status: v.literal('ok'), ...item.entries }),
  failure,
])
export const projectRemovalInput = v.strictObject({ ...project, item_id: id })
export const projectRemovalOutput = v.union([v.object({ status: v.literal('ok') }), failure])

export { publicUserIdentity } from '../../governance/contracts/organization-public.api.ts'

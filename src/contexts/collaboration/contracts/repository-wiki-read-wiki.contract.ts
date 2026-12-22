import { resourceFieldSchema, resourceInputSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { parseReadWikiInput } from './repository-read-wiki-input.schema.ts'

const scope = { subject: resourceFieldSchema, repositoryId: resourceFieldSchema }
const absent = v.optional(v.undefined())
const failure = v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) })
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    revision: v.optional(v.undefined()),
    pages: v.array(v.object({ slug: v.string(), version: v.number() })),
  }),
  failure,
])
const revisionOutput = v.union([
  v.object({
    status: v.literal('ok'),
    pages: v.optional(v.undefined()),
    revision: v.object({
      slug: v.string(),
      version: v.number(),
      content: v.string(),
      pathVersion: v.number(),
    }),
  }),
  failure,
])

const inputSchema = resourceInputSchema(parseReadWikiInput)
const actions = {
  list: {
    operationId: 'repository.wiki.list',
    input: inputSchema({ ...scope, slug: absent, version: absent }),
    output: listOutput,
  },
  read: {
    operationId: 'repository.wiki.read',
    input: inputSchema({ ...scope, slug: v.string(), version: absent }),
    output: revisionOutput,
  },
  revision: {
    operationId: 'repository.wiki.revision',
    input: inputSchema({ ...scope, slug: v.string(), version: v.number() }),
    output: revisionOutput,
  },
}

export const readWikiContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.list.input, actions.read.input, actions.revision.input]),
  outputFor(input: { slug?: string }) {
    return input.slug === undefined ? listOutput : revisionOutput
  },
} as const

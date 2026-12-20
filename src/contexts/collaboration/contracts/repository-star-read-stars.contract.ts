import * as v from 'valibot'
import {
  parsedResourceInput,
  resourceFieldSchema,
} from '../../../core/resource/resource-input.core.ts'
import { parseReadStarsInput } from './repository-read-stars-input.schema.ts'

const failure = v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) })
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    summary: v.optional(v.undefined()),
    repositories: v.array(
      v.object({
        id: v.string(),
        ownerId: v.string(),
        name: v.string(),
        description: v.optional(v.string()),
        starredAt: v.optional(v.number()),
        languages: v.optional(v.array(v.string())),
        modifiedAt: v.optional(v.number()),
        viewerStarred: v.optional(v.boolean()),
        archived: v.optional(v.boolean()),
        count: v.optional(v.number()),
        lists: v.optional(v.array(v.string())),
      }),
    ),
  }),
  failure,
])
const summaryOutput = v.union([
  v.object({
    status: v.literal('ok'),
    repositories: v.optional(v.undefined()),
    summary: v.object({ starred: v.boolean(), count: v.number() }),
  }),
  failure,
])

const actions = {
  list: {
    operationId: 'repository.star.list',
    input: parsedResourceInput(
      {
        subject: resourceFieldSchema,
        repositoryId: v.optional(v.undefined()),
        profileId: v.optional(resourceFieldSchema),
      },
      parseReadStarsInput,
    ),
    output: listOutput,
  },
  summary: {
    operationId: 'repository.star.summary',
    input: parsedResourceInput(
      { subject: resourceFieldSchema, repositoryId: resourceFieldSchema },
      parseReadStarsInput,
    ),
    output: summaryOutput,
  },
}

export const readStarsContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.list.input, actions.summary.input]),
  outputFor(input: { repositoryId?: string }) {
    return input.repositoryId === undefined ? listOutput : summaryOutput
  },
} as const

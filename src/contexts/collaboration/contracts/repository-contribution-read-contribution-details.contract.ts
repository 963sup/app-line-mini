import * as v from 'valibot'

const id = v.pipe(v.string(), v.minLength(1), v.maxLength(512))
const cursor = v.object({ time: v.number(), id })

export const readContributionDetailsContract = {
  operationId: 'repository.contribution.details',
  authentication: 'required',
  input: v.object({
    profileId: id,
    year: v.optional(v.number()),
    repositoryId: id,
    date: v.string(),
    after: v.optional(cursor),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      rows: v.array(
        v.object({
          id: v.string(),
          number: v.number(),
          title: v.string(),
          time: v.number(),
          ownerId: v.string(),
        }),
      ),
      next: v.nullable(cursor),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const

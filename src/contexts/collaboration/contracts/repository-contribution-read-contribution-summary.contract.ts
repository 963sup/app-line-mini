import * as v from 'valibot'

const id = v.pipe(v.string(), v.minLength(1), v.maxLength(512))

export const readContributionSummaryContract = {
  operationId: 'repository.contribution.summary',
  authentication: 'required',
  input: v.object({ profileId: id, year: v.optional(v.number()) }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      daily: v.array(
        v.object({
          date: v.string(),
          count: v.number(),
          repositories: v.record(v.string(), v.number()),
        }),
      ),
      months: v.array(
        v.object({
          month: v.string(),
          repositories: v.array(v.object({ id: v.string(), name: v.string(), count: v.number() })),
        }),
      ),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const

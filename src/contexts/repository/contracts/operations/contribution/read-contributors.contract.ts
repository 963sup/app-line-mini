import * as v from 'valibot'

const id = v.pipe(v.string(), v.minLength(1), v.maxLength(512))

export const contract = {
  operationId: 'repository.contribution.contributors',
  authentication: 'required',
  input: v.object({
    ownerId: id,
    repositoryId: v.pipe(
      id,
      v.check((value) => !value.includes('/')),
    ),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      contributors: v.array(v.object({ uid: v.string(), count: v.number() })),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const

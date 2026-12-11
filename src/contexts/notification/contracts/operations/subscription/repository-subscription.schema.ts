import * as v from 'valibot'
export const subscriptionScope = {
  subject: v.pipe(v.string(), v.nonEmpty()),
  repositoryId: v.pipe(
    v.string(),
    v.nonEmpty(),
    v.maxLength(512),
    v.check((id) => !id.includes('/')),
  ),
}
export const subscriptionResult = v.union([
  v.object({ status: v.picklist(['not-found', 'unauthenticated', 'forbidden']) }),
  v.object({
    status: v.literal('ok'),
    watching: v.boolean(),
    recent: v.array(v.object({ id: v.string(), number: v.number(), occurredAt: v.number() })),
  }),
])

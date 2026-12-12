import * as v from 'valibot'
import { watchKinds } from '../../../domain/subscription/repository-watch.ts'
export const watchPolicy = v.variant('mode', [
  v.object({ mode: v.literal('participating') }),
  v.object({ mode: v.literal('all') }),
  v.object({ mode: v.literal('legacy-closures') }),
  v.object({
    mode: v.literal('custom'),
    kinds: v.pipe(v.array(v.picklist(watchKinds)), v.minLength(1), v.maxLength(watchKinds.length)),
  }),
])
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
    policy: watchPolicy,
    recent: v.array(v.object({ id: v.string(), number: v.number(), occurredAt: v.number() })),
  }),
])

import type { CheckInOutEvent } from '../contracts/repository-public.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'

type Destination = {
  channel?: 'line' | 'telegram'
  to: string
  observedAt: number
  destination: string
}
type Sources = {
  access: (
    scope: TransactionScope,
    repositoryId: string,
    subject: string,
    ownerId: string,
  ) => Promise<{ archived: boolean; ownerGeneration: number } | undefined>
  destination: (scope: TransactionScope, subject: string) => Promise<Destination | undefined>
}
async function recipient(scope: TransactionScope, event: CheckInOutEvent, sources: Sources) {
  if (
    !event.privateResult ||
    !/^[a-f0-9]{64}$/.test(event.id) ||
    !/^[a-f0-9]{64}$/.test(event.sessionId) ||
    !Number.isSafeInteger(event.privateResult.ownerGeneration) ||
    event.privateResult.ownerGeneration < 0 ||
    !Number.isSafeInteger(event.occurredAt)
  )
    return
  const access = await sources.access(scope, event.repositoryId, event.actorId, event.ownerId)
  if (!access || access.archived || access.ownerGeneration !== event.privateResult.ownerGeneration)
    return
  const binding = await sources.destination(scope, event.actorId)
  if (!binding || binding.observedAt > event.occurredAt) return
  return binding
}

/** Source event and durable consumer task already share the business transaction. Only the
 * explicitly requested MINI App result, never group commands, may create one guarded push. */
export async function stagePrivateActivityResult(
  scope: TransactionScope,
  event: CheckInOutEvent,
  sources: Sources,
  stage: (binding: Destination) => void,
) {
  const binding = await recipient(scope, event, sources)
  if (!binding) return
  stage(binding)
}

/** Re-authorize both durable source and consent on each delivery. Only contact the
 * identity provider and the bot after the same snapshot proves the recipient. */
export async function authorizePrivateActivity(
  guard: { repositoryId: string; eventId: string; observedAt: number } | undefined,
  to: string,
  sources: Sources & {
    snapshot: <T>(read: (scope: TransactionScope) => Promise<T>) => Promise<T>
    event: (
      scope: TransactionScope,
      repositoryId: string,
      id: string,
    ) => Promise<CheckInOutEvent | undefined>
    enabled: (subject: string) => Promise<boolean>
    channel?: 'telegram' | 'line'
    action?: CheckInOutEvent['type']
    bot: () => Promise<string>
  },
) {
  if (!guard) return false
  const { repositoryId, eventId, observedAt } = guard
  const delivery = await sources.snapshot(async (scope) => {
    const event = await sources.event(scope, repositoryId, eventId)
    if (!event || (sources.action && sources.action !== event.type)) return
    const binding = await recipient(scope, event, sources)
    if (
      (sources.channel && binding?.channel !== sources.channel) ||
      binding?.to !== to ||
      binding.observedAt !== observedAt
    )
      return
    return { subject: event.actorId, destination: binding.destination }
  })
  return (
    !!delivery &&
    (await sources.enabled(delivery.subject)) &&
    (await sources.bot()) === delivery.destination
  )
}

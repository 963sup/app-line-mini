import type { CheckInOutEvent } from '../../../contexts/collaboration/contracts/repository-public.api.ts'

export function routeActivity(
  event: CheckInOutEvent,
  binding: { channel?: 'line' | 'telegram'; to: string; observedAt: number; destination: string },
  ports: {
    line: () => void
    telegram: (job: {
      repositoryId: string
      eventId: string
      observedAt: number
      to: string
      bot: string
      sendBefore: number
      action: CheckInOutEvent['type']
    }) => void
  },
) {
  if (binding.channel === 'telegram')
    return ports.telegram({
      repositoryId: event.repositoryId,
      eventId: event.id,
      observedAt: binding.observedAt,
      to: binding.to,
      bot: binding.destination,
      sendBefore: event.occurredAt + 15 * 60 * 1000,
      action: event.type,
    })
  if (binding.channel === 'line') ports.line()
}

/** The source transaction is already committed. Transport issues cannot undo attendance. */
export async function dispatchActivityResult(
  event: Pick<CheckInOutEvent, 'repositoryId' | 'id'>,
  publish: () => Promise<unknown>,
  deliver?: (event: Pick<CheckInOutEvent, 'repositoryId' | 'id'>) => Promise<unknown>,
) {
  const result = await publish()
  if (deliver)
    try {
      await deliver(event)
    } catch {
      console.warn('Personal delivery unavailable')
    }
  return result
}

import type { CheckInOutEvent } from '../../../contracts/workforce-public.api.ts'

const prefix = 'private-activity:'

/** Map only the authorized attendance destination to its durable provider attempt. */
export function stagePrivateAttendanceDelivery(
  event: CheckInOutEvent,
  binding: {
    channel?: 'line' | 'telegram'
    to: string
    observedAt: number
    destination: string
  },
  ports: {
    telegram: (job: {
      repositoryId: string
      eventId: string
      observedAt: number
      to: string
      bot: string
      sendBefore: number
      action: CheckInOutEvent['type']
    }) => void
    miniAppUrl: () => string
    deliveryRetryKey: (parts: ReadonlyArray<string>) => string
    stage: (
      key: string,
      request: { to: string; messages: Array<{ type: 'text'; text: string }> },
      guard: string,
    ) => void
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
  if (binding.channel !== 'line') return
  const key = ports.deliveryRetryKey(['private-activity', event.id])
  const guard = prefix + JSON.stringify([event.repositoryId, event.id, binding.observedAt])
  const url =
    ports.miniAppUrl() +
    '/repositories/' +
    encodeURIComponent(event.ownerId) +
    '/' +
    event.repositoryId +
    '/actions/activity?session=' +
    event.sessionId
  ports.stage(
    key,
    {
      to: binding.to,
      messages: [
        {
          type: 'text',
          text:
            (event.type === 'activity.checked-in'
              ? '簽到成功 / Check-in confirmed'
              : '簽退成功 / Check-out confirmed') +
            '\n' +
            url,
        },
      ],
    },
    guard,
  )
}

export function decodePrivateActivityGuard(guard: string) {
  if (!guard.startsWith(prefix)) return
  let parts: unknown
  try {
    parts = JSON.parse(guard.slice(prefix.length))
  } catch {
    return
  }
  if (!Array.isArray(parts) || parts.length !== 3) return
  const [repositoryId, eventId, observedAt] = parts as Array<unknown>
  if (
    typeof repositoryId !== 'string' ||
    !/^[a-f0-9-]{36}$/i.test(repositoryId) ||
    typeof eventId !== 'string' ||
    !/^[a-f0-9]{64}$/.test(eventId) ||
    typeof observedAt !== 'number'
  )
    return
  return { repositoryId, eventId, observedAt }
}

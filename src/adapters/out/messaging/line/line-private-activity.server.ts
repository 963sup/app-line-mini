import type { CheckInOutEvent } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'

const prefix = 'private-activity:'

export function privateActivityPush(
  event: CheckInOutEvent,
  binding: { to: string; observedAt: number },
  ports: {
    miniAppUrl: () => string
    deliveryRetryKey: (parts: ReadonlyArray<string>) => string
    stage: (
      key: string,
      request: { to: string; messages: Array<{ type: 'text'; text: string }> },
      guard: string,
    ) => void
  },
) {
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

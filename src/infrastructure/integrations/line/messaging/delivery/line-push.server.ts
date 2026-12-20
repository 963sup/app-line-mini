import type { RuntimeMessagingClient } from '../line-runtime-client.server.ts'
import type { Delivery } from './line-protocol.protocol.ts'

/** Execute one provider attempt with the key and payload already pinned by the worker. */
export async function sendLinePush(
  client: Pick<RuntimeMessagingClient, Delivery['method']>,
  delivery: Delivery,
  key: string,
) {
  switch (delivery.method) {
    case 'pushMessage':
      await client.pushMessage(delivery.request, key)
      break
    case 'multicast':
      await client.multicast(delivery.request, key)
      break
    case 'narrowcast':
      await client.narrowcast(delivery.request, key)
      break
    case 'broadcast':
      await client.broadcast(delivery.request, key)
      break
  }
}

/** Decode persisted channel guards. A delivery is allowed only by its current source. */
export function checkLineDeliveryGuard(
  guard: string,
  delivery: Delivery,
  ports: {
    activity: (guard: string, to: string) => Promise<boolean>
    trial: (guard: string, to: string) => Promise<boolean>
    group: (target: { repositoryId: string; revision: string; groupId: string }) => Promise<boolean>
  },
) {
  if (delivery.method !== 'pushMessage') return Promise.resolve(false)
  const { to } = delivery.request
  if (guard.startsWith('private-activity:')) return ports.activity(guard, to)
  if (guard.startsWith('trial:') && guard.split(':').length === 4) return ports.trial(guard, to)
  const [repositoryId, revision] = guard.split(':')
  return ports.group({ repositoryId, revision, groupId: to })
}

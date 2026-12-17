import type { RuntimeMessagingClient } from '../runtime-client.server.ts'
import type { Delivery } from './outbox.server.ts'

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

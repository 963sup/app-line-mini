import { identityFirestore } from '../../../firebase/admin/identity.server.ts'
import { openInbox } from '../inbox/inbox.server.ts'
import type { Delivery } from './outbox.server.ts'

export function platformInbox() {
  return openInbox(identityFirestore())
}

export async function enqueueDelivery(key: string, delivery: Delivery) {
  await platformInbox().outbox.enqueue(key, delivery)
}

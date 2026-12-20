import { createIssueOperation } from '../repository/repository-manage-issue.server.ts'
import { repositoryEventBus } from '../../events/bootstrap-repository-event-bus.server.ts'
import { sendLineDelivery } from '../line-messaging/line-messaging-line-delivery.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'

export function issueOperation(
  request: Request & { waitUntil?: (work: Promise<unknown>) => void },
) {
  return createIssueOperation(repositoryEventBus(), () => {
    const delivery = Promise.resolve().then(() => sendLineDelivery(adminFirestore()))
    if (request.waitUntil) {
      request.waitUntil(delivery.catch((error: unknown) => console.error(error)))
      return Promise.resolve()
    }
    return delivery
  })
}

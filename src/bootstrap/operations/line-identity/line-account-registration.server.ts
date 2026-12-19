import { updatePrivateDelivery } from '../../../contexts/communication/notification/contracts/application.ts'
import type { RegistrationReply } from '../../../adapters/in/line/registration.server.ts'
import { configuredChatLink } from '../account/chat-link.server.ts'
import { randomUUID } from 'node:crypto'
import { registerLineChat } from '../../../contexts/governance/iam/contracts/application.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { ensureFirebaseUser } from '../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import {
  lineRegistrationStore,
  recordPrivateLinePreference,
} from '../../../infrastructure/persistence/iam/firestore/line-identity.server.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/config.server.ts'
import {
  registrationProfileName,
  verifyRuntimeBotDestination,
} from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import { receiveRegistration } from '../../../adapters/in/line/registration.server.ts'
import type { WebhookBatch } from '../../../adapters/in/line/payload.ts'

export { lineAccountRegistration } from '../../../adapters/in/line/registration.server.ts'

export function setLineNotification(input: Parameters<typeof updatePrivateDelivery>[0]) {
  return updatePrivateDelivery(input, {
    principal: principalForLineAccount,
    work: firestoreUnitOfWork,
    record: recordPrivateLinePreference,
  })
}

export function handleRegistration(
  batch: WebhookBatch,
  reserved: ReadonlySet<string>,
  reply: RegistrationReply,
  verify = verifyRuntimeBotDestination,
  now = Date.now,
) {
  return receiveRegistration(batch, reserved, reply, verify, {
    profileName: registrationProfileName,
    principal: principalForLineAccount,
    link: configuredChatLink(),
    preference: setLineNotification,
    register: (subject, input) => {
      const channel = loginChannelId()
      return registerLineChat(input, {
        newId: randomUUID,
        now,
        work: firestoreUnitOfWork(),
        store: (scope) => lineRegistrationStore(scope, channel, batch.destination, subject),
        ensureUser: ensureFirebaseUser,
      })
    },
  })
}

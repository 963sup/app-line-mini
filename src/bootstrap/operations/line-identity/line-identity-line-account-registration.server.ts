import { measure } from './line-identity-timing.server.ts'
import { chatLinks } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-chat-link.server.ts'
import { updatePrivateDelivery } from '../../../contexts/communication/contracts/notification-application.api.ts'
import type { RegistrationReply } from '../../../contexts/governance/adapters/inbound/line/line-registration.server.ts'
import { configuredChatLink } from '../account/account-chat-link.server.ts'
import { randomUUID } from 'node:crypto'
import { firestoreUsernames } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-username.server.ts'
import { registerLineChat } from '../../../contexts/governance/contracts/iam-application.api.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { ensureFirebaseUser } from '../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'
import { principalForLineAccount } from '../account/account-principal.server.ts'
import {
  lineRegistrationStore,
  recordPrivateLinePreference,
} from '../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-line-identity.server.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/line-config.server.ts'
import {
  registrationProfileName,
  verifyRuntimeBotDestination,
} from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import { receiveRegistration } from '../../../contexts/governance/adapters/inbound/line/line-registration.server.ts'
import type { WebhookBatch } from '../../../contexts/communication/adapters/inbound/line/line-payload.adapter.ts'

function setLineNotification(input: Parameters<typeof updatePrivateDelivery>[0]) {
  return updatePrivateDelivery(input, {
    principal: principalForLineAccount,
    work: firestoreUnitOfWork,
    record: recordPrivateLinePreference.bind(null, chatLinks),
  })
}

export function handleRegistration(
  batch: WebhookBatch,
  reserved: ReadonlySet<string>,
  reply: RegistrationReply,
  verify = verifyRuntimeBotDestination,
  now = Date.now,
) {
  return receiveRegistration(
    batch,
    reserved,
    (...args) => measure('line_reply', () => reply(...args)),
    (destination) => measure('line_destination', () => verify(destination)),
    {
      profileName: (subject) => measure('line_profile', () => registrationProfileName(subject)),
      principal: principalForLineAccount,
      link: configuredChatLink(),
      preference: setLineNotification,
      register: (subject, input) => {
        const channel = loginChannelId()
        return registerLineChat(input, {
          newId: randomUUID,
          now,
          work: {
            run: (execute) =>
              measure('firestore_registration', () => firestoreUnitOfWork().run(execute)),
          },
          store: (scope) =>
            lineRegistrationStore(
              scope,
              channel,
              batch.destination,
              subject,
              firestoreUsernames(scope),
            ),
          ensureUser: (uid) => measure('firebase_user', () => ensureFirebaseUser(uid)),
        })
      },
    },
  )
}

import { randomUUID } from 'node:crypto'
import {
  registerLineChat,
  updateLinePreference,
} from '../../../contexts/iam/contracts/application.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/index.server.ts'
import { ensureFirebaseUser } from '../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import {
  lineRegistrationStore,
  recordPrivateLinePreference,
} from '../../../infrastructure/persistence/iam/firestore/line-identity.server.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/config.server.ts'
import { verifyRuntimeBotDestination } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import { receiveRegistration } from '../../../adapters/in/line/registration.server.ts'
import type { WebhookBatch } from '../../../adapters/in/line/payload.ts'

export { lineAccountRegistration } from '../../../adapters/in/line/registration.server.ts'

export function handleRegistration(
  batch: WebhookBatch,
  reserved: ReadonlySet<string>,
  reply: (token: string, text: string) => Promise<void>,
  verify = verifyRuntimeBotDestination,
  now = Date.now,
) {
  return receiveRegistration(batch, reserved, reply, verify, {
    preference: (input) =>
      updateLinePreference(input, {
        principal: principalForLineAccount,
        work: firestoreUnitOfWork,
        record: recordPrivateLinePreference,
      }),
    register: (subject, input) => {
      const candidate = 'line-' + randomUUID()
      const channel = loginChannelId()
      return registerLineChat(input, {
        candidate,
        now,
        work: firestoreUnitOfWork(),
        store: (scope) => lineRegistrationStore(scope, channel, batch.destination, subject),
        ensureUser: ensureFirebaseUser,
      })
    },
  })
}

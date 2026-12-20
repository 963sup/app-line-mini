import { isFirebaseUserEnabled } from '../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'
import { createHash, randomBytes } from 'node:crypto'
import {
  changeChatLink,
  resolveChatSubject,
} from '../../../contexts/communication/contracts/channel-application.api.ts'

import type { LinkIntent } from '../../../contexts/communication/contracts/channel-application.api.ts'

import { serverEnv } from '../../../environments/environment-server.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { configuredTelegramSender } from '../../../infrastructure/integrations/telegram/telegram-messaging.server.ts'
import { chatLinks } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-chat-link.server.ts'

export function configuredChatLink() {
  const sender = configuredTelegramSender(serverEnv('TELEGRAM_BOT_TOKEN'))
  return (
    sender &&
    ((input: LinkIntent) =>
      changeChatLink(sender.botId, input, {
        unit: firestoreUnitOfWork(),
        store: chatLinks,
        clock: Date.now,
        secret: () => randomBytes(18).toString('base64url'),
        digest: (value) => createHash('sha256').update(value).digest('hex'),
      }))
  )
}

export function principalForTelegramChat(bot: string, chat: string) {
  return resolveChatSubject(bot, chat, {
    read: (inspect) =>
      readFirestoreSnapshot(adminFirestore(), (scope) => inspect(chatLinks(scope))),
    enabled: isFirebaseUserEnabled,
  })
}

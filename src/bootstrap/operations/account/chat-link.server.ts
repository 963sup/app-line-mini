import { isFirebaseUserEnabled } from '../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import { createHash, randomBytes } from 'node:crypto'
import { changeChatLink, resolveChatSubject } from '../../../contexts/iam/contracts/application.ts'
import type { LinkIntent } from '../../../contexts/iam/contracts/application.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import {
  adminFirestore,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
  telegram,
} from '../../../infrastructure/index.server.ts'
import { chatLinks } from '../../../infrastructure/persistence/iam/firestore/chat-link.server.ts'

export function configuredChatLink() {
  const sender = telegram.configuredTelegramSender(serverEnv('TELEGRAM_BOT_TOKEN'))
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

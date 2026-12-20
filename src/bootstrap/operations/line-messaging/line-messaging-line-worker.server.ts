import { mayReplyToGroup } from './line-messaging-line-group-interaction.server.ts'
import type { LineJob } from '../../../infrastructure/execution/execution-poll.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import { processCommand } from '../../../infrastructure/integrations/line/messaging/chat/line-command.server.ts'
import {
  lineReply,
  processReply,
} from '../../../infrastructure/integrations/line/messaging/delivery/line-reply.server.ts'
import { lineEntries } from './line-messaging-line-entries.server.ts'
import { openInbox } from '../../../infrastructure/persistence/messaging/messaging-line-inbox.server.ts'
import { sendLineDelivery } from './line-messaging-line-delivery.server.ts'

export type { LineJob }

export function lineJobProcessor(job: LineJob) {
  let client: Awaited<ReturnType<typeof runtimeMessagingClient>> | undefined
  const connection = () => Promise.resolve((client ??= runtimeMessagingClient()))
  const db = adminFirestore()
  const inbox = openInbox(db)
  const entries = job === 'command' ? lineEntries().entries : []
  const process: Record<LineJob, () => Promise<boolean>> = {
    command: () => processCommand(inbox, entries),
    outbox: () => sendLineDelivery(db, connection),
    reply: () =>
      processReply(
        inbox,
        async (token, message) => lineReply(await connection())(token, message),
        undefined,
        Date.now,
        mayReplyToGroup,
      ),
  }
  return process[job]
}

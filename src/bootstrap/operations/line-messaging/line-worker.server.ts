import type { LineJob } from '../../../infrastructure/execution/poll.server.ts'
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import { processCommand } from '../../../infrastructure/integrations/line/messaging/chat/command.server.ts'
import {
  lineReply,
  processReply,
} from '../../../infrastructure/integrations/line/messaging/delivery/reply.server.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import { openInbox } from '../../../infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { sendLineDelivery } from './line-delivery.server.ts'

export type { LineJob }

export function lineJobProcessor(job: LineJob, entries: Array<ChatEntry>) {
  let client: Awaited<ReturnType<typeof runtimeMessagingClient>> | undefined
  const connection = () => Promise.resolve((client ??= runtimeMessagingClient()))
  const db = adminFirestore()
  const inbox = openInbox(db)
  return job === 'command'
    ? () => processCommand(inbox, entries)
    : job === 'outbox'
      ? () => sendLineDelivery(db, connection)
      : () =>
          processReply(inbox, async (token, message) =>
            lineReply(await connection())(token, message),
          )
}

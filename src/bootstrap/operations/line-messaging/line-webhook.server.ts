import {
  receiveSignedEvents,
  reservedMenuReplies,
} from '../../../adapters/in/line/receive.server.ts'
import { handleTrial } from './line-review.server.ts'
import { acceptLineBatch } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import { nativeMenus } from '../../../infrastructure/integrations/line/messaging/rich-menu/grid.ts'
import { deliverConversationResponse } from '../../../contexts/repository/contracts/application.ts'
import { deliveryOutbox } from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { deliverConversationSummary } from '../../../infrastructure/integrations/line/messaging/group/conversation-delivery.server.ts'
import { conversationEvents } from '../../../adapters/in/line/conversation-event.ts'
import { collectConversationEvents, summarizeLineConversation } from './line-conversation.server.ts'
import { readFirestoreInterfaceLocale } from '../../dependencies/account/firestore/profile.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import { identifyLinkedGroup } from '../../../contexts/iam/contracts/application.ts'
import { handleSignedGroupIntents } from '../../../adapters/in/line/group-events.ts'
import { identifyLineGroup, leaveLineGroup } from '../account/line-group-bindings.server.ts'
import {
  acknowledgeRead,
  runtimeMessagingClient,
} from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import {
  lineReply,
  processReply,
} from '../../../infrastructure/integrations/line/messaging/delivery/reply.server.ts'
import {
  handleRegistration,
  lineAccountRegistration,
} from '../line-identity/line-account-registration.server.ts'
import { receive } from './receive.server.ts'
import { messagingChannelSecret } from '../../../infrastructure/integrations/line/messaging/config.server.ts'
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import { openInbox } from '../../../infrastructure/integrations/line/messaging/inbox/inbox.server.ts'

import { handleLineGroupInteraction } from './line-group-interaction.server.ts'

export async function handleLineWebhook(request: Request) {
  const reserved = reservedMenuReplies(nativeMenus('https://miniapp.line.me'))
  const entries: Array<ChatEntry> = [...lineAccountRegistration(), ...reserved.entries]
  let client: ReturnType<typeof runtimeMessagingClient> | undefined
  async function reply(
    token: string,
    message: Parameters<ReturnType<typeof lineReply>>[1],
    operation: string,
  ) {
    try {
      await lineReply((client ??= runtimeMessagingClient()))(token, message)
    } catch (error) {
      console.warn(
        'LINE inline reply failed',
        operation,
        error instanceof Error ? error.name : typeof error,
      )
    }
  }
  return receive(
    request,
    messagingChannelSecret(),
    entries,
    (batch) =>
      acceptLineBatch(batch, entries, {
        enqueue: (queued) => openInbox(adminFirestore()).accept(queued),
        acknowledge: (token, id) =>
          acknowledgeRead(() => (client ??= runtimeMessagingClient()), token, id),
        reply,
      }),
    (batch) =>
      receiveSignedEvents(batch, {
        registration: (payload) =>
          handleRegistration(payload, reserved.unavailable, (token, text) =>
            reply(token, { type: 'text', text }, 'registration'),
          ),
        trial: (payload) =>
          handleTrial(payload, (token, text) =>
            reply(token, { type: 'text', text }, 'review-trial'),
          ),
        group: (payload) =>
          handleSignedGroupIntents(payload, {
            identify: (user, group, time) =>
              identifyLinkedGroup(user, group, time, principalForLineAccount, identifyLineGroup),
            leave: leaveLineGroup,
            reply: (token, text, operation) => reply(token, { type: 'text', text }, operation),
            interaction: handleLineGroupInteraction,
            processReply: (id) =>
              processReply(
                openInbox(adminFirestore()),
                (token, response) =>
                  lineReply((client ??= runtimeMessagingClient()))(token, response),
                id,
              ),
            conversation: (message, question) =>
              deliverConversationResponse(message.userId, {
                subjectFor: async (id) => (await principalForLineAccount(id))?.subject,
                read: (subject) =>
                  summarizeLineConversation(
                    subject,
                    message.destination,
                    message.groupId,
                    undefined,
                    question,
                  ),
                deliver: async (id, summary, subject) =>
                  deliverConversationSummary(
                    (client ??= runtimeMessagingClient()),
                    id,
                    message.destination,
                    message.eventId,
                    summary,
                    deliveryOutbox(adminFirestore()),
                    message.timestamp,
                    subject ? await readFirestoreInterfaceLocale(subject) : undefined,
                  ),
              }),
          }),
      }),
    (payload) => collectConversationEvents(payload.destination, conversationEvents(payload)),
  )
}

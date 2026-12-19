import { privateAttendanceEntries } from '../../../adapters/in/line/attendance.ts'
import { privateCommandHelp } from '../../../adapters/in/line/command-help.ts'
import { handlePersonal } from './personal.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { scopedConversation } from '../../../infrastructure/persistence/repository/firestore/conversation.server.ts'
import { linePushFailure } from '../../../infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'
import { lineConversationDelivery } from '../../../adapters/out/messaging/line/conversation-response.server.ts'
import { registrationReply } from '../../../infrastructure/integrations/line/messaging/messages/registration.ts'
import { notificationSettings } from '../../../infrastructure/integrations/line/messaging/messages/notification-settings.ts'
import {
  receiveSignedEvents,
  reservedMenuReplies,
} from '../../../adapters/in/line/receive.server.ts'
import { handleTrial } from './line-review.server.ts'
import { acceptLineBatch } from '../../../infrastructure/integrations/line/messaging/events/accept-batch.server.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import { participationUrl } from '../../../infrastructure/integrations/line/mini-app/url.ts'
import { nativeMenus } from '../../../infrastructure/integrations/line/messaging/rich-menu/grid.ts'
import {
  deliverConversationResponse,
  maySendConversationAnswer,
  memberAnswer,
} from '../../../contexts/resource/contracts/application.ts'
import { deliveryOutbox } from '../../../infrastructure/persistence/messaging/line-outbox.server.ts'
import {
  conversationAlreadyAccepted,
  deliverConversationSummary,
} from '../../../infrastructure/integrations/line/messaging/group/conversation-delivery.server.ts'
import { conversationEvents } from '../../../adapters/in/line/conversation-event.ts'
import {
  canReadMemberAnswer,
  collectConversationEvents,
  conversationPermitted,
  setGroupRecording,
  summarizeLineConversation,
} from './line-conversation.server.ts'
import { readFirestoreInterfaceLocale } from '../../dependencies/account/firestore/profile.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import { identifyLinkedGroup } from '../../../contexts/governance/iam/contracts/application.ts'
import { handleSignedGroupIntents } from '../../../adapters/in/line/group-events.ts'
import { identifyLineGroup, leaveLineGroup } from '../account/line-group-bindings.server.ts'
import {
  acknowledgeRead,
  runtimeMessagingClient,
  verifyRuntimeBotDestination,
} from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import {
  inlineLineReply,
  inlineTextReply,
  lineReply,
  processReply,
} from '../../../infrastructure/integrations/line/messaging/delivery/reply.server.ts'
import {
  handleRegistration,
  lineAccountRegistration,
  setLineNotification,
} from '../line-identity/line-account-registration.server.ts'
import { receive } from './receive.server.ts'
import { messagingChannelSecret } from '../../../infrastructure/integrations/line/messaging/config.server.ts'
import { openInbox } from '../../../infrastructure/persistence/messaging/line-inbox.server.ts'
import { handleLineGroupInteraction } from './line-group-interaction.server.ts'

export async function handleLineWebhook(request: Request) {
  const reserved = reservedMenuReplies(nativeMenus('https://miniapp.line.me'))
  const entries: Array<ChatEntry> = [
    privateCommandHelp(),
    ...privateAttendanceEntries(participationUrl),
    notificationSettings(),
    ...lineAccountRegistration(),
    ...reserved.entries,
  ]
  let client: ReturnType<typeof runtimeMessagingClient> | undefined
  const connection = () => (client ??= runtimeMessagingClient())
  const reply = inlineLineReply(connection)
  const replyText = inlineTextReply(reply)
  return receive(
    request,
    messagingChannelSecret(),
    entries,
    (batch) =>
      acceptLineBatch(batch, entries, {
        enqueue: (queued) => openInbox().accept(queued),
        acknowledge: (token, id) => acknowledgeRead(connection, token, id),
        reply,
      }),
    (batch) =>
      receiveSignedEvents(batch, {
        registration: async (payload) =>
          handleRegistration(
            await handlePersonal(payload, replyText),
            reserved.unavailable,
            registrationReply(reply),
          ),
        trial: (payload) =>
          handleTrial(payload, (token, text) => replyText(token, text, 'review-trial')),
        group: (payload) =>
          handleSignedGroupIntents(payload, {
            leaveUrl: participationUrl('leave'),
            historyUrl: participationUrl('history'),
            recording: setGroupRecording,
            verify: verifyRuntimeBotDestination,
            preference: setLineNotification,
            identify: (user, group, time) =>
              identifyLinkedGroup(user, group, time, principalForLineAccount, identifyLineGroup),
            leave: leaveLineGroup,
            reply: replyText,
            interaction: handleLineGroupInteraction,
            processReply: (id) =>
              processReply(
                openInbox(),
                (token, response) => lineReply(connection())(token, response),
                id,
              ),
            alreadyAccepted: (message) =>
              conversationAlreadyAccepted(deliveryOutbox(), message.destination, message.eventId),
            conversation: (message, question) =>
              deliverConversationResponse(message.userId, {
                subjectFor: async (id) => (await principalForLineAccount(id))?.subject,
                read: async (subject) => {
                  const id = message.userId
                  if (question && id) {
                    const answer = await readFirestoreSnapshot(adminFirestore(), async (scope) => {
                      const record = await scopedConversation(
                        scope,
                        message.destination,
                        message.groupId,
                      ).read()
                      if (
                        record &&
                        record.policy.subject !== subject &&
                        (await canReadMemberAnswer(scope, message.groupId, record, subject, id))
                      )
                        return memberAnswer(record, subject, id, question)
                    })
                    if (answer)
                      return (await connection().isMember?.(message.groupId, id))
                        ? answer
                        : undefined
                  }
                  return summarizeLineConversation(
                    subject,
                    message.destination,
                    message.groupId,
                    undefined,
                    question,
                  )
                },
                deliver: lineConversationDelivery(
                  message,
                  readFirestoreInterfaceLocale,
                  linePushFailure,
                  (id, destination, eventId, summary, timestamp, locale) =>
                    deliverConversationSummary(
                      connection(),
                      id,
                      destination,
                      eventId,
                      summary,
                      deliveryOutbox(),
                      timestamp,
                      locale,
                      async () =>
                        !summary?.memberSubject ||
                        (await connection().isMember?.(message.groupId, id))
                          ? maySendConversationAnswer(
                              summary,
                              async () => (await principalForLineAccount(id))?.subject,
                              (work) => readFirestoreSnapshot(adminFirestore(), work),
                              (scope) =>
                                scopedConversation(scope, destination, message.groupId).read(),
                              (scope, current) =>
                                summary?.memberSubject
                                  ? canReadMemberAnswer(
                                      scope,
                                      message.groupId,
                                      current,
                                      summary.memberSubject,
                                      id,
                                    )
                                  : conversationPermitted(scope, message.groupId, current),
                            )
                          : false,
                    ),
                ),
              }),
          }),
      }),
    (payload) => collectConversationEvents(payload.destination, conversationEvents(payload)),
  )
}

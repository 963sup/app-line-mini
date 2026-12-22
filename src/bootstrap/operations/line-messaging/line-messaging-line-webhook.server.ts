import { creationGuide } from '../../../contexts/communication/adapters/inbound/line/line-private-creation.adapter.ts'
import { handlePrivateCreation } from './line-messaging-private-creation.server.ts'
import { lineEntries } from './line-messaging-line-entries.server.ts'
import { handlePersonal } from './line-messaging-personal.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { scopedConversation } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts'
import {
  acceptedLineRetry,
  deliveryRetryKey,
  linePushFailure,
  lineRetryWindowMs,
} from '../../../infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts'
import { lineConversationDelivery } from '../../../contexts/communication/adapters/outbound/messaging/line/messaging-conversation-response.server.ts'
import {
  registrationPrompt,
  registrationReply,
} from '../../../infrastructure/integrations/line/messaging/messages/line-registration.protocol.ts'
import { receiveSignedEvents } from '../../../interfaces/webhooks/line/line-receive.server.ts'
import { registrationGuide } from '../../../contexts/governance/adapters/inbound/line/line-registration.server.ts'
import { handleTrial, isTrialMessage } from './line-messaging-line-review.server.ts'
import { acceptLineBatch } from '../../../infrastructure/integrations/line/messaging/events/line-accept-batch.server.ts'
import {
  miniAppUrl,
  participationUrl,
} from '../../../infrastructure/integrations/line/mini-app/line-url.protocol.ts'
import {
  deliverConversationResponse,
  identifyLinkedGroup,
  maySendConversationAnswer,
  memberAnswer,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import {
  deliveryOutbox,
  openInbox,
} from '../../dependencies/line-messaging/firestore/line-messaging-queues.server.ts'
import { summaryDelivery } from '../../../contexts/communication/adapters/outbound/messaging/line/messaging-conversation-summary.server.ts'
import { conversationEvents } from '../../../contexts/communication/adapters/inbound/line/line-conversation-event.adapter.ts'
import {
  canReadMemberAnswer,
  collectConversationEvents,
  conversationPermitted,
  setGroupRecording,
  summarizeLineConversation,
} from './line-messaging-line-conversation.server.ts'
import { readFirestoreInterfaceLocale } from '../../dependencies/account/firestore/account-profile.server.ts'
import { principalForLineAccount } from '../account/account-principal.server.ts'
import { handleSignedGroupIntents } from '../../../contexts/communication/adapters/inbound/line/line-group-events.adapter.ts'
import { identifyLineGroup, leaveLineGroup } from '../account/account-line-group-bindings.server.ts'
import {
  acknowledgeRead,
  runtimeMessagingClient,
  verifyRuntimeBotDestination,
} from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import {
  inlineLineReply,
  inlineTextReply,
  lineReply,
  processReply,
} from '../../../infrastructure/integrations/line/messaging/delivery/line-reply.server.ts'
import { handleRegistration } from '../line-identity/line-identity-line-account-registration.server.ts'
import { receive } from './line-messaging-receive.server.ts'
import { messagingChannelSecret } from '../../../infrastructure/integrations/line/messaging/line-config.server.ts'
import {
  groupAccess,
  handleLineGroupInteraction,
  mayReplyToGroup,
} from './line-messaging-line-group-interaction.server.ts'

const { conversationAlreadyAccepted, deliverConversationSummary } = summaryDelivery(
  deliveryRetryKey,
  lineRetryWindowMs,
  acceptedLineRetry,
)

export async function handleLineWebhook(request: Request) {
  const { entries, unavailable } = lineEntries()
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
            unavailable,
            registrationReply(reply),
          ),
        trial: (payload) =>
          handleTrial(payload, (token, text) => replyText(token, text, 'review-trial')),
        group: (payload) =>
          handleSignedGroupIntents(payload, {
            miniApp: miniAppUrl(),
            leaveUrl: participationUrl('leave'),
            historyUrl: participationUrl('history'),
            recording: setGroupRecording,
            verify: verifyRuntimeBotDestination,
            access: groupAccess,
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
                Date.now,
                mayReplyToGroup,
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
    creationGuide(
      registrationGuide({
        verify: verifyRuntimeBotDestination,
        registered: async (id) => !!(await principalForLineAccount(id)),
        trial: isTrialMessage,
        prompt: (token) => reply(token, registrationPrompt(), 'registration-guide'),
      }),
      new Set(entries.flatMap((entry) => (entry.text ? [entry.text] : []))),
      handlePrivateCreation,
      reply,
    ),
  )
}

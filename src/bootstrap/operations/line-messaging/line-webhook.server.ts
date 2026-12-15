import { handleTrial } from './line-review.server.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import { nativeMenus } from '../../../infrastructure/integrations/line/messaging/rich-menu/native-menu.ts'
import { deliverConversationResponse } from '../../../contexts/content/contracts/application.ts'
import { deliveryOutbox } from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { deliverConversationSummary } from '../../../infrastructure/integrations/line/messaging/group/conversation-delivery.server.ts'
import { conversationEvents } from '../../../infrastructure/integrations/line/messaging/group/conversation-event.ts'
import { collectConversationEvents, summarizeLineConversation } from './line-conversation.server.ts'
import { readFirestoreInterfaceLocale } from '../../dependencies/account/firestore/profile.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import {
  handleGroupEvents,
  identifyGroupCommand,
} from '../../../infrastructure/integrations/line/messaging/group/group-events.ts'
import { identifyLineGroup, leaveLineGroup } from '../account/line-group-bindings.server.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import {
  lineReply,
  processReply,
} from '../../../infrastructure/integrations/line/messaging/delivery/reply.server.ts'
import {
  handleRegistration,
  lineAccountRegistration,
} from '../line-identity/line-account-registration.server.ts'
import { receive } from '../../../infrastructure/integrations/line/messaging/webhook/receive.server.ts'
import { messagingChannelSecret } from '../../../infrastructure/integrations/line/messaging/config.server.ts'
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import { openInbox } from '../../../infrastructure/integrations/line/messaging/inbox/inbox.server.ts'

import { handleLineGroupInteraction } from './line-group-interaction.server.ts'

export async function handleLineWebhook(request: Request) {
  const unavailable = new Set(
    nativeMenus('https://miniapp.line.me').flatMap(({ definition }) =>
      definition.areas.flatMap(({ action }) =>
        action.type === 'message' && action.text ? [action.text] : [],
      ),
    ),
  )
  const entries: Array<ChatEntry> = [
    ...lineAccountRegistration(),
    ...[...unavailable].map((text) => ({
      inlineReply: true as const,
      text,
      conversations: ['user'] as const,
      publicReply: text + '，請留意後續公告。',
    })),
  ]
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
    async (batch) => {
      const queued = batch.jobs.filter((job) => !job.inlineReply)
      if (queued.length) await openInbox(adminFirestore()).accept({ ...batch, jobs: queued })
      for (const job of batch.jobs) {
        if (job.readToken) {
          try {
            await (client ??= runtimeMessagingClient()).markMessagesAsReadByToken({
              markAsReadToken: job.readToken,
            })
          } catch (error) {
            console.warn(
              'LINE mark as read failed',
              job.eventId,
              error instanceof Error ? error.name : typeof error,
            )
          }
        }
        if (!job.inlineReply) continue
        let message = job.message
        if (job.command && job.command.kind !== 'event') {
          const command = job.command
          const entry = entries.find(
            (candidate) => candidate.inlineReply && candidate.postback === command.operation,
          )
          if (!entry?.privatePostback) throw new Error('缺少即時回覆處理程式')
          const text = await entry.privatePostback(command.context.subject, command.context)
          message = { type: 'text', text }
        }
        if (message && job.token) await reply(job.token, message, job.eventId)
      }
    },
    async (payload) => {
      await handleRegistration(payload, unavailable, (token, text) =>
        reply(token, { type: 'text', text }, 'registration'),
      )
      await handleTrial(payload, (token, text) =>
        reply(token, { type: 'text', text }, 'review-trial'),
      )
      await handleGroupEvents(payload, identifyGroupCommand, {
        async identify(groupId, userId, timestamp, replyToken) {
          const principal = await principalForLineAccount(userId)
          if (principal) await identifyLineGroup(principal.subject, groupId, timestamp)
          await reply(
            replyToken,
            {
              type: 'text',
              text: principal ? '群組 ID：' + groupId : '請先登入 MINI App，再查詢群組 ID。',
            },
            'identify-group',
          )
        },
        async message(message) {
          const question = /^問答[：:]\s*(.{1,300})$/u.exec(message.text)?.[1]?.trim()
          if (message.text === '群組摘要' || question) {
            const accepted = await deliverConversationResponse(message.userId, {
              subjectFor: async (id) => (await principalForLineAccount(id))?.subject,
              read: (subject) =>
                summarizeLineConversation(
                  subject,
                  message.destination,
                  message.groupId,
                  undefined,
                  question,
                ),
              deliver: async (id, summary) => {
                const actor = await principalForLineAccount(id)
                const locale = actor ? await readFirestoreInterfaceLocale(actor.subject) : undefined
                return deliverConversationSummary(
                  (client ??= runtimeMessagingClient()),
                  id,
                  message.destination,
                  message.eventId,
                  summary,
                  deliveryOutbox(adminFirestore()),
                  message.timestamp,
                  locale,
                )
              },
            })
            await reply(
              message.replyToken,
              {
                type: 'text',
                text: question
                  ? accepted
                    ? '回答已私訊。'
                    : '無可提供的回答。'
                  : accepted
                    ? '摘要已私訊。'
                    : '目前無法提供群組摘要。',
              },
              'conversation-summary',
            )
            return
          }
          const replyId = await handleLineGroupInteraction(message)
          if (replyId) {
            await processReply(
              openInbox(adminFirestore()),
              async (token, response) =>
                lineReply((client ??= runtimeMessagingClient()))(token, response),
              replyId,
            )
          }
        },
        leave: leaveLineGroup,
      })
    },
    (payload) => collectConversationEvents(payload.destination, conversationEvents(payload)),
  )
}

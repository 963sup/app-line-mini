/** @publicHttpRoute /api/line/group-notifications */
import { parse } from 'valibot'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import {
  checkConversationAssistant,
  conversationReviewInbox,
  conversationSettings,
  conversationTools,
  managedGroupResources,
  operateConversation,
  operateGroupSettings,
} from '../../../../../bootstrap/operations/line-messaging/line-messaging-public.server.ts'
import {
  assistantScope,
  conversationInput,
} from '../../../../../contexts/communication/contracts/channel-conversation-input.schema.ts'
import { manageGroupBindingContract } from '../../../../../contexts/communication/contracts/channel-ownership-manage-group-binding.contract.ts'
import { manageGroupBindingForActor } from '../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  groupId,
  groupWorkInput,
} from '../../../../../contexts/communication/contracts/channel-group-binding-input.schema.ts'
import { expectedActor } from '../../../../../core/resource/resource-input.core.ts'
import { jsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'

/** 將同一 POST 的交談、群組設定交給已驗證操作者的操作入口。 */
export function groupNotificationSettings({ request }: { request: Request }) {
  return jsonEndpoint(
    request,
    parseSettings,
    (input) =>
      withPrincipal(request, input, ({ subject }, command) => {
        if (command.kind === 'scoped') return manageGroupBindingForActor({ subject }, command.data)
        if (command.expectedSubject !== undefined && command.expectedSubject !== subject)
          return { status: 'forbidden' } as const
        if (command.kind === 'group-resources')
          return managedGroupResources(subject, command.groupId, command.work)
        if (command.kind === 'check-assistant')
          return checkConversationAssistant(subject, command.data)
        if (command.kind === 'assistant') return conversationSettings(subject, command.data)
        if (command.kind === 'tools')
          return conversationTools(subject, undefined, command.includeDigestGroups)
        if (command.kind === 'reviews') return conversationReviewInbox(subject)
        if (command.kind === 'conversation') return operateConversation(subject, command.data)
        return operateGroupSettings(subject, command)
      }),
    { 'bot-unavailable': 503, 'budget-exceeded': 429 },
  )
}

function parseSettings(value: unknown) {
  if (
    value &&
    typeof value === 'object' &&
    'action' in value &&
    value.action === 'group-resources' &&
    'groupId' in value
  ) {
    const actor = expectedActor(value)
    if (!actor.expectedSubject) throw Error('Missing subject')
    return {
      kind: 'group-resources' as const,
      work: 'work' in value && value.work === true,
      groupId: parse(groupId, value.groupId),
      ...actor,
    }
  }
  if (value && typeof value === 'object' && 'action' in value && value.action === 'group-work') {
    const actor = expectedActor(value)
    if (!actor.expectedSubject) throw Error('Missing subject')
    return { kind: 'work' as const, data: parse(groupWorkInput, value), ...actor }
  }

  if (
    value &&
    typeof value === 'object' &&
    'action' in value &&
    typeof value.action === 'string' &&
    value.action.startsWith('conversation-')
  ) {
    const actor = expectedActor(value)
    if (value.action === 'conversation-check-assistant' && actor.expectedSubject)
      return { kind: 'check-assistant' as const, data: parse(assistantScope, value), ...actor }
    if (value.action === 'conversation-settings')
      return { kind: 'assistant' as const, data: parse(assistantScope, value), ...actor }
    if (value.action === 'conversation-tools')
      return {
        kind: 'tools' as const,
        includeDigestGroups: 'includeDigestGroups' in value && value.includeDigestGroups === true,
        ...actor,
      }
    if (value.action === 'conversation-review-inbox') return { kind: 'reviews' as const, ...actor }
    return { kind: 'conversation' as const, data: parse(conversationInput, value), ...actor }
  }
  const data = parse(manageGroupBindingContract.input, value)
  return { kind: 'scoped' as const, data }
}

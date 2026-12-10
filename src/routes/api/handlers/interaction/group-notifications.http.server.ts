/** @publicHttpRoute /api/line/group-notifications */
import { parse } from 'valibot'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { operateGroupSettings } from '../../../../bootstrap/operations/line-messaging/line-group-notifications.server.ts'
import { conversationInput } from '../../../../contexts/interaction/contracts/operations/conversation.input.ts'
import { lineBindingInput } from '../../../../contexts/interaction/contracts/operations/group-binding.input.ts'
import { expectedActor, publicSearch, resourceFields } from '../../../../core/resource/input.ts'
import { jsonEndpoint } from '../../../../infrastructure/http/response/json-endpoint.server.ts'

/** 將同一 POST 的交談、群組設定與既有 Repository 設定格式交給已驗證操作者的操作入口。 */
export function groupNotificationSettings({ request }: { request: Request }) {
  return jsonEndpoint(request, parseSettings, (input) =>
    withPrincipal(request, input, ({ subject }, command) => {
      if (
        command.kind !== 'legacy' &&
        command.expectedSubject !== undefined &&
        command.expectedSubject !== subject
      )
        return { status: 'forbidden' } as const
      return operateGroupSettings(subject, command)
    }),
  )
}

function parseSettings(value: unknown) {
  if (
    value &&
    typeof value === 'object' &&
    'action' in value &&
    typeof value.action === 'string' &&
    value.action.startsWith('conversation-')
  ) {
    const actor = expectedActor(value)
    if (value.action === 'conversation-tools')
      return {
        kind: 'tools' as const,
        includeDigestGroups: 'includeDigestGroups' in value && value.includeDigestGroups === true,
        ...actor,
      }
    if (value.action === 'conversation-review-inbox') return { kind: 'reviews' as const, ...actor }
    return { kind: 'conversation' as const, data: parse(conversationInput, value), ...actor }
  }
  if (value && typeof value === 'object' && 'resource' in value)
    return {
      kind: 'scoped' as const,
      data: parse(lineBindingInput, value),
      ...expectedActor(value),
    }
  return {
    kind: 'legacy' as const,
    data: {
      ...resourceFields(value, ['repositoryId', 'action']),
      groupId: publicSearch(value, ['groupId']).groupId,
    },
  }
}

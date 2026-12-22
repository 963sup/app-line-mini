export type { ConversationItem } from '../domain/channel-conversation-item.entity.ts'
export type { Candidate, CandidateFields } from '../domain/channel-conversation-candidate.entity.ts'
export type { AssistantSettings } from '../ports/inbound/channel-conversation-operation.in-port.ts'
export type { AssistantCheck } from '../ports/outbound/channel-assistant-check.out-port.ts'
export { lineCapabilities } from '../domain/channel-group-binding-capabilities.vo.ts'
export type { LineCapability } from '../domain/channel-group-binding-capabilities.vo.ts'
export type {
  LineBindingInput,
  LineBindingView,
  LineBindingSettings,
} from '../ports/inbound/channel-group-settings.in-port.ts'
export type { GroupWork, WorkChange } from '../domain/channel-group-binding-group-work.policy.ts'
export { canAdvanceWork } from '../domain/channel-group-binding-group-work.policy.ts'

export const groupNotificationsPath = '/api/line/group-notifications' as const

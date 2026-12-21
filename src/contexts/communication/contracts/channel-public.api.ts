export type { AttachmentArchive } from '../ports/outbound/channel-attachment-archive.out-port.ts'
export type { ConversationMediaProvider } from '../ports/outbound/channel-source-processing.out-port.ts'
export type { ConversationResponsePorts } from '../ports/outbound/channel-response-delivery.out-port.ts'
export type { SummaryProvider } from '../ports/outbound/channel-summary-provider.out-port.ts'
export type {
  ConversationAttachment,
  ConversationEvent,
  ConversationSummary,
} from '../domain/channel-conversation.aggregate.ts'

export type { CandidateProvider } from '../ports/outbound/channel-candidate-provider.out-port.ts'
export { candidateChangeSchema } from './channel-conversation-candidate.schema.ts'
export { conversationMediaByteLimit } from '../domain/channel-conversation.aggregate.ts'

export type { PersonalCommand } from '../domain/channel-conversation-personal.service.ts'
export type {
  CheckAssistant,
  AssistantCheck,
} from '../ports/outbound/channel-assistant-check.out-port.ts'
export {
  conversationScope,
  digestNotice,
  digestRevision,
  type ConversationInput,
} from './channel-conversation-input.schema.ts'
export { matchesBindingScope } from '../domain/channel-group-binding-resource-group.aggregate.ts'
export { isLineCapabilityActiveAt as activeLineCapability } from '../domain/channel-group-binding-active-line-capability.policy.ts'
export type { GroupAction } from '../domain/channel-group-binding-capabilities.vo.ts'
export type {
  CreationKind,
  CreationSession,
  CreationInput,
} from '../domain/channel-conversation-creation.policy.ts'

export type {
  GroupCheckInIntent,
  GroupCheckInResult,
} from '../domain/channel-group-binding-capabilities.vo.ts'

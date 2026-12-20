export type { AttachmentArchive } from '../application/channel-attachment-archive.out-port.ts'
export type { ConversationMediaProvider } from '../application/channel-source-processing.out-port.ts'
export type { ConversationResponsePorts } from '../application/channel-response-delivery.out-port.ts'
export type { SummaryProvider } from '../application/channel-summary-provider.out-port.ts'
export type {
  ConversationAttachment,
  ConversationEvent,
  ConversationSummary,
} from '../domain/channel-conversation.aggregate.ts'

export type { CandidateProvider } from '../application/channel-candidate-provider.out-port.ts'
export { candidateChangeSchema } from './channel-conversation-candidate.schema.ts'
export { conversationMediaByteLimit } from '../domain/channel-conversation.aggregate.ts'

export type { PersonalCommand } from '../domain/channel-conversation-personal.service.ts'
export type {
  CheckAssistant,
  AssistantCheck,
} from '../application/channel-assistant-check.out-port.ts'
export {
  conversationScope,
  digestNotice,
  digestRevision,
} from './channel-conversation-input.schema.ts'
export { matchesBindingScope } from '../domain/channel-group-binding-resource-group.aggregate.ts'
export { isLineCapabilityActiveAt as activeLineCapability } from '../domain/channel-group-binding-active-line-capability.policy.ts'

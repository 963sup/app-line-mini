export type { AttachmentArchive } from '../application/ports/out/conversation-services/conversation/attachment-archive.ts'
export type { ConversationMediaProvider } from '../application/ports/out/conversation-services/conversation/source-processing.ts'
export type { ConversationResponsePorts } from '../application/ports/out/conversation-services/conversation/response-delivery.ts'
export type { SummaryProvider } from '../application/ports/out/conversation-services/conversation/summary-provider.ts'
export type {
  ConversationAttachment,
  ConversationEvent,
  ConversationSummary,
} from '../domain/conversation/conversation.ts'

export type { CandidateProvider } from '../application/ports/out/conversation-services/conversation/candidate-provider.ts'
export { candidateChangeSchema } from './conversation-candidate.ts'
export { conversationMediaByteLimit } from '../domain/conversation/conversation.ts'
export type { ConversationInput } from '../application/ports/in/conversation-services/conversation/conversation-operation.ts'
export type { PersonalCommand } from '../domain/conversation/personal.ts'
export type {
  CheckAssistant,
  AssistantCheck,
} from '../application/ports/out/conversation-services/conversation/assistant-check.ts'
export { conversationScope, digestNotice, digestRevision } from './operations/conversation.input.ts'
export { matchesBindingScope, type GroupBinding } from '../domain/group-binding/resource-group.ts'
export { isLineCapabilityActiveAt as activeLineCapability } from '../domain/group-binding/active-line-capability.ts'

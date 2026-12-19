import { readParticipation } from '../application/queries/human/read-participation.ts'
import { recordParticipation } from '../application/commands/human/record-participation.ts'

export { eligibleParticipation } from '../application/queries/human/eligible-participation.ts'
export { readOwnActiveParticipation } from '../application/queries/human/active-participation.ts'
export { participationAccess } from '../domain/human/check-in-access.ts'
export { setRecording } from '../application/commands/intangible/conversation/set-recording.ts'
export { commitGroupCheckIn } from '../application/commands/human/group-check-in.ts'
export { authorizeBoundCheckIn } from '../application/queries/human/authorize-bound-check-in.ts'
export { canEnableGroupCheckIn } from '../domain/human/group-check-in.ts'

export const participationHandlers = { readParticipation, recordParticipation }
export { manageHuman, toggleHumanInterval } from '../application/commands/human/manage-human.ts'
export { manageInventory } from '../application/commands/physical/manage-inventory.ts'
export { listInformation } from '../application/queries/information/list-information.ts'
export { resolveReference } from '../application/queries/information/resolve-reference.ts'

export { writeFile } from '../application/commands/information/write-file.ts'
export { maxFileBytes } from './index.ts'
export {
  downloadRevision,
  resolveFileRevision,
  readFiles,
} from '../application/queries/information/read-files.ts'
export { publishFileRevision } from '../application/commands/information/write-file.ts'
export { extractWorkItems } from '../application/queries/information/extract-work-items.ts'
export { operateKnowledgeEntry } from '../application/commands/information/manage-knowledge-entry.ts'
export type { KnowledgeEntryCommand } from './index.ts'
export {
  manageExpenseClaim,
  submitExpenseClaim,
} from '../application/commands/financial/manage-expense-claim.ts'
export type { ExpenseClaimCommand, ExpenseClaimReference } from './index.ts'
export { manageConversationExpense } from '../application/commands/financial/manage-conversation-expense.ts'
export type { ExpenseDraft } from './index.ts'
export { conversationClaimId } from './index.ts'
export type { ExpenseCurrency } from './index.ts'
export { expenseClaimRepositoryAccess } from '../application/services/financial/expense-claim-access.ts'
export { readPersonalExpenses } from '../application/queries/financial/read-personal-expenses.ts'
export { readExpenseClaims } from '../application/queries/financial/read-expense-claims.ts'
export type { ExpenseClaimRow } from '../application/queries/financial/read-expense-claims.ts'
export { summarizeApprovedClaims } from '../application/queries/financial/summarize-approved-claims.ts'
export { managePersonalExpense } from '../application/commands/financial/manage-personal-expense.ts'
export {
  operateBudget,
  type BudgetOperation,
} from '../application/commands/financial/operate-budget.ts'
export type { BudgetDependencies } from '../application/ports/out/financial/budget-dependencies.ts'
export {
  operateDisbursement,
  type DisbursementOperation,
} from '../application/commands/financial/operate-disbursement.ts'
export { receiveCheckout } from '../application/event-handlers/financial/receive-checkout.ts'
export type { DisbursementDependencies } from '../application/ports/out/financial/disbursement-dependencies.ts'
export { budgetGovernanceEnabled } from '../application/queries/financial/budget-governance.ts'

/** Points use cases exposed to the trusted composition root. */
export {
  createPointsProgram,
  changePointsAuthorization,
} from '../application/commands/financial/manage-points.ts'
export { readPoints } from '../application/queries/financial/read-points.ts'
export { isActiveAuthorization } from '../domain/financial/points/authorization/points-authorization.ts'
export {
  operatePoints,
  executeFinancialPoints,
  readFinancialPointsReceipt,
  type PointsOperation,
} from '../application/commands/financial/operate-points.ts'
export type { PointsDependencies } from '../application/ports/out/financial/points-dependencies.ts'
export { applyConversationClaim } from '../application/commands/financial/manage-conversation-expense.ts'
export {
  readParticipationAccess,
  listEligibleActivities,
} from '../application/queries/human/eligible-participation.ts'
export { operateHuman } from '../application/commands/human/manage-human.ts'
export { operateParticipation } from '../application/commands/human/operate-participation.ts'
export {
  repositoryExpenses,
  type MajorSubmission,
} from '../application/services/financial/repository-expenses.ts'
export { publishRepositoryFile } from '../application/commands/information/write-file.ts'
export { extractionWriter } from '../application/queries/information/extract-work-items.ts'
export { operatePersonalExpense } from '../application/commands/financial/manage-personal-expense.ts'

export { runGroupCheckIn } from '../application/commands/human/group-check-in.ts'

export { resolveIssueEvidence } from '../application/queries/information/resolve-reference.ts'

export {
  collectConversationBatch,
  collectAuthorizedBatch,
  processConversationSources,
  extractPendingCandidates,
} from '../application/commands/intangible/conversation/process-conversation-sources.ts'
export type { AttachmentTarget } from '../application/ports/out/intangible/conversation/attachment-archive.ts'
export type { ConversationSourceStore } from '../application/ports/out/intangible/conversation/source-processing.ts'
export {
  summarizeConversation,
  commitConversationSummary,
} from '../application/commands/intangible/conversation/summarize-conversation.ts'
export type {
  Conversation,
  ConversationEvent,
} from '../domain/intangible/conversation/conversation.ts'
export { digestDay, nextDigestSlot } from '../domain/intangible/daily-digest/digest-window.ts'
export { prepareConversationOperation } from '../application/commands/intangible/conversation/prepare-conversation-operation.ts'
export {
  deliverConversationResponse,
  maySendConversationAnswer,
} from '../application/commands/intangible/conversation/deliver-conversation-response.ts'
export type { ConversationInput } from '../application/ports/in/intangible/conversation/conversation-operation.ts'
export {
  scheduleConversationDigest,
  commitDigestPeriod,
  resolveDigestContent,
  authorizedDigest,
  prepareDigestContent,
  finishDigestContent,
} from '../application/commands/intangible/conversation/scheduled-digest.ts'
export {
  readConversationReviewInbox,
  readAssistantSettings,
  readConversationTools,
  resolveConversationToolRows,
} from '../application/queries/intangible/conversation/read-conversation-projections.ts'
export {
  authorizedConversation,
  permitsConversationPolicy,
  permitsConversationScope,
} from '../application/queries/intangible/conversation/permits-conversation-policy.ts'
export { confirmedTools, type Tool } from '../domain/intangible/confirmed-item/confirmed-tools.ts'
export {
  archiveConversationAttachment,
  authorizeAttachmentArchive,
  sameAttachmentTarget,
} from '../application/commands/intangible/conversation/archive-attachment.ts'
export { prepareConversationBatches } from '../application/commands/intangible/conversation/process-conversation-sources.ts'
export { operateConfirmedTool } from '../application/commands/intangible/conversation/operate-confirmed-tool.ts'
export { manageCalendarEntry } from '../application/commands/intangible/conversation/manage-calendar-entry.ts'
export { enqueueDueDigests } from '../application/commands/intangible/conversation/enqueue-due-digests.ts'
export {
  operateConversation,
  readConversationResponse,
  manageDigestSubscription,
} from '../application/commands/intangible/conversation/operate-conversation.ts'
export { activeConversationBinding } from '../application/queries/intangible/conversation/permits-conversation-policy.ts'
export { readAuthorizedConversationRows } from '../application/queries/intangible/conversation/read-conversation-projections.ts'
export { conversationSourceStore } from '../application/commands/intangible/conversation/process-conversation-sources.ts'
export { publishDigestContent } from '../application/commands/intangible/conversation/scheduled-digest.ts'
export { scheduleDueConversations } from '../application/commands/intangible/conversation/scheduled-digest.ts'
export { memberAnswer } from '../application/queries/intangible/conversation/member-answer.ts'
export { personal } from '../application/commands/intangible/conversation/personal.ts'
export { dailyBudget } from '../application/commands/intangible/conversation/daily-budget.ts'
export { checkAssistant } from '../application/commands/intangible/conversation/check-assistant.ts'
export { projectParticipationCalendar } from '../application/queries/human/participation-calendar.ts'
export { cachedCalendar } from '../application/commands/human/calendar-cache.ts'
export { readSchedule } from '../application/queries/human/schedule.ts'

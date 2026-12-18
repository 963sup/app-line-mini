export type { ManageRepositoryAccess } from '../application/ports/out/access/manage-access.ts'
export type { NamedAccessCommand } from '../application/ports/out/access/named-access.ts'
export type {
  CountActionRuns,
  LoadActionRuns,
} from '../application/ports/out/actions/read-action-runs.ts'
export type { SubmitDiscussion } from '../application/ports/out/discussion/manage-discussions.ts'
export type {
  DiscussionCategory,
  DiscussionReader,
  DiscussionSummary,
} from '../application/ports/out/discussion/read-discussions.ts'
export type { WriteEvidenceReference } from '../application/ports/out/issue/manage-issue-evidence.ts'
export type {
  RelationIntent,
  WriteRelation,
} from '../application/ports/out/issue-relation-graph/manage-issue-relations.ts'
export type { ManageIssue } from '../application/ports/out/issue/manage-issue.ts'
export type { SaveLabel } from '../application/ports/out/label/manage-labels.ts'
export type { Label, ReadLabels } from '../application/ports/out/label/read-labels.ts'
export type { SaveMilestone } from '../application/ports/out/milestone/manage-milestones.ts'
export type { ReadMilestones } from '../application/ports/out/milestone/read-milestones.ts'
export type { SetVisibility } from '../application/ports/out/repository/set-visibility.ts'
export type { Transfer } from '../application/ports/out/repository/transfer-repository.ts'
export type { StarReader } from '../application/ports/out/star/read-stars.ts'
export type { SetStar } from '../application/ports/out/star/set-star.ts'
export type { WikiReader } from '../application/ports/out/wiki/read-wiki.ts'
export type { RenameWiki } from '../application/ports/out/wiki/rename-wiki.ts'
export type { SaveWikiRevision } from '../application/ports/out/wiki/revise-wiki.ts'
export { listIssueParticipants } from '../../iam/contracts/index.ts'
export {
  contributionDays,
  contributionInterval,
  contributionPeriod,
} from '../domain/contribution/period.ts'
export {
  answerPublication,
  compareCategories,
  compareDiscussionComments,
  compareDiscussions,
  discussionAccess,
  discussionOpening,
  sameDiscussionCategory,
  sameDiscussionComment,
  sameDiscussionOpening,
  canPostDiscussionComment,
  canReactToDiscussionComment,
  changeDiscussion,
  changeDiscussionAnnouncement,
  changeDiscussionComment,
  initialDiscussionState,
} from '../domain/discussion/discussion.ts'
export type { IssueChange } from '../domain/issue/issue.ts'
export {
  canReactToIssueComment,
  changeIssue,
  changeIssueComment,
  initialIssueState,
} from '../domain/issue/issue.ts'
export { mentionedAccounts } from '../domain/issue/mentions.ts'
export { permitsIssueRelation } from '../../iam/contracts/index.ts'
export {
  repositoryRetentionChecks,
  isValidRepositoryCreation as validRepositoryCreation,
  type RepositoryCreation,
  type Repository,
  type RepositoryOwner,
} from '../domain/repository/repository.ts'
export { isUnbornVersionHistory } from '../domain/repository/version-state.ts'
export { issueClosureRun } from '../domain/actions/workflows.ts'

export { commentReactionKinds } from '../domain/repository/comment-reactions.ts'
export type {
  CommentReaction,
  CommentReactionChange,
} from '../domain/repository/comment-reactions.ts'

export { retainCommentHistory } from '../domain/repository/comment-history.ts'
export type { CommentRevision } from '../domain/repository/comment-history.ts'

export type {
  VersionScope,
  VersionCommand,
  VersionState,
  VersionReceipt,
  VersionStore,
  VersionReader,
  VersionView,
} from '../application/ports/out/version-control/store.ts'

export type {
  ObserveVisit,
  InsightReader,
  InsightStore,
} from '../application/ports/out/insights/read-insights.ts'
export { addVisit } from '../domain/traffic/traffic.ts'
export type { TrafficDay } from '../domain/traffic/traffic.ts'
export type { DiscussionContribution } from '../domain/discussion/contribution-insights.ts'
export { dependencyEndpoint } from '../domain/issue-relation-graph/dependency-insights.ts'
export type { DependencyEdge } from '../domain/issue-relation-graph/dependency-insights.ts'
export { repositorySubscriptions } from '../domain/actions/automations.ts'
export { internalClosureWorkflow, type RunMetric } from '../domain/actions/run-metrics.ts'

export { createDeliveryAttempt } from '../domain/actions/delivery-attempt.ts'
export type {
  AttemptObservation,
  MeasuredDeliveryAttempt,
} from '../domain/actions/delivery-attempt.ts'

export type { RepositoryMetadata } from '../domain/repository/metadata.ts'

export { snapshotWorkflow } from '../domain/actions/manual-workflow.ts'
/** The adapter persists workflow facts, not the workflow Application command. */
export type { ManualRun, WorkflowTriggerConfiguration } from '../domain/actions/manual-workflow.ts'
export type {
  WorkflowStore,
  WorkflowReceipt,
} from '../application/ports/out/actions/manual-workflow.ts'

export type {
  IssueContentPatch,
  IssueEditFacts,
  IssueEditTarget,
} from '../application/ports/out/issue/edit-issue.ts'

export { canEditIssueContent } from '../domain/issue/issue.ts'

export {
  collaborationEvent,
  collaborationEventId,
} from '../domain/repository/collaboration-event.ts'
export type {
  CollaborationEvent,
  CollaborationResourceKind,
} from '../domain/repository/collaboration-event.ts'
export type { FollowUpStore } from '../application/ports/out/issue/follow-up-store.ts'
export type { FollowUpRun } from '../domain/issue/follow-up.ts'

export { inlineVersionUnits } from '../domain/commits/data-document.ts'
export { sitePoint, distanceInKm } from '../domain/location/location.ts'

export type { ReadInbox } from '../application/ports/out/inbox/read-inbox.ts'

export type { SetNoticeState } from '../application/ports/out/inbox/set-notice-state.ts'

export type { ThreadAssignment, ThreadState } from '../domain/inbox/thread.ts'

export { applyAssignment } from '../domain/inbox/thread.ts'

export { changeThreadFlags } from '../domain/inbox/thread.ts'

export type { IssueMentionFact } from '../application/ports/out/inbox/issue-mention.ts'

export type { CollaborationFact } from '../domain/inbox/collaboration.ts'

export type { CandidatePage } from '../application/ports/out/inbox/collaboration.ts'

export {
  legacyWatch,
  watchesActivity,
  watchKinds,
} from '../domain/subscription/repository-watch.ts'

export type {
  ActiveWatch,
  WatchPolicy,
  WatchKind,
} from '../domain/subscription/repository-watch.ts'

export type { ContentBlock } from '../domain/commits/blocks.ts'
export { resolveBlockIssue } from '../domain/commits/issue-source.ts'

export type { Appointment } from '../domain/actions/appointment.ts'
export type { AppointmentStore } from '../application/ports/out/actions/appointment-store.ts'

export type { ConfirmedToolLocation } from '../domain/confirmed-item/confirmed-tools.ts'
export type { AnnouncementStore } from '../application/ports/out/announcement/announcement-store.ts'
export type { Announcement } from '../domain/announcement/announcement.ts'
export type { RestrictedAnnouncementStore } from '../application/ports/out/announcement/manage-restricted-announcement.ts'
export type { RestrictedAnnouncement } from '../domain/announcement/restricted-announcement.ts'

export type { Conversation } from '../domain/conversation/conversation.ts'
export { hasPendingEvidence as awaitingEvidence } from '../domain/conversation/conversation.ts'
export type { CalendarEntryStore } from '../application/ports/out/calendar-entry-store.ts'
export type { CalendarEntry } from '../domain/confirmed-item/calendar-entry.ts'

export {
  changeRepositoryPublication,
  nextGovernanceVersion,
  matchesRepositoryCreation,
  matchesRepositoryMove,
  transferRepositoryOwnership,
} from '../domain/repository/governance.ts'

export {
  acceptsRepositoryScope,
  changeDirectGrant,
  changeRepositoryTeamGrant,
  repositoryTeamChange,
  repositoryTeamDirectory,
} from '../domain/repository/grants.ts'

export { conversationWriteState } from '../domain/conversation/conversation.ts'
export {
  activityWindow,
  compareRepositoryActivity,
  compareStarredRepositories,
  rankPopularRepositories,
} from '../domain/repository/star.ts'
export { mayWriteWiki, sameWikiRevision, sameWikiRename } from '../domain/wiki/wiki.ts'

export {
  canListRepository,
  compareRepositoryNames,
  repositoryCollaborators,
  repositoryDisclosure,
} from '../domain/repository/directory.ts'

export {
  acceptIssueChange,
  canChangeIssue,
  matchesIssueTarget,
  releaseIssueAssignments,
  planIssueChange,
} from '../domain/issue/work-state.ts'

export { matchesSnapshotTrigger } from '../domain/actions/automations.ts'

export {
  issueCommentAccess,
  issueCommentActivity,
  issueCreatedEvent,
  issueCreationAccess,
  issueCreationIdentity,
  planIssueComment,
  planIssueCreation,
  resolveIssueCreationBlock,
} from '../domain/issue/publication.ts'
export { conversationMessageLimit } from '../domain/conversation/conversation.ts'
export type { ConversationEvidenceStore } from '../application/ports/out/conversation/evidence-store.ts'
export type { ConversationEvidence } from '../domain/conversation/evidence.ts'
export { evidenceTerms } from '../domain/conversation/embedding.ts'
export { needsIndex } from '../domain/conversation/index-state.ts'
export { searchableSource } from '../domain/conversation/media-evidence.ts'
export { currentVector, vectorKey } from '../domain/conversation/vector-state.ts'
export type { Session as PersonalSession } from '../domain/conversation/personal.ts'
export type { DailySpend } from '../application/ports/out/conversation/daily-spend.ts'

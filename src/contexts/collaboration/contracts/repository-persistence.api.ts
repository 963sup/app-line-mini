export type { ManageRepositoryAccess } from '../application/repository-manage-access.out-port.ts'
export type { NamedAccessCommand } from '../application/repository-named-access.out-port.ts'
export type {
  CountActionRuns,
  LoadActionRuns,
} from '../application/repository-read-action-runs.out-port.ts'
export type { SubmitDiscussion } from '../application/repository-manage-discussions.out-port.ts'
export type {
  DiscussionCategory,
  DiscussionReader,
  DiscussionSummary,
} from '../application/repository-read-discussions.out-port.ts'
export type { WriteEvidenceReference } from '../application/repository-manage-issue-evidence.out-port.ts'
export type {
  RelationIntent,
  WriteRelation,
} from '../application/repository-manage-issue-relations.out-port.ts'
export type { ManageIssue } from '../application/repository-manage-issue.out-port.ts'
export type { SaveLabel } from '../application/repository-manage-labels.out-port.ts'
export type { Label, ReadLabels } from '../application/repository-read-labels.out-port.ts'
export type { SaveMilestone } from '../application/repository-manage-milestones.out-port.ts'
export type { ReadMilestones } from '../application/repository-read-milestones.out-port.ts'
export type { SetVisibility } from '../application/repository-set-visibility.out-port.ts'
export type { Transfer } from '../application/repository-transfer-repository.out-port.ts'
export type { StarReader } from '../application/repository-read-stars.out-port.ts'
export type { SetStar } from '../application/repository-set-star.out-port.ts'
export type { WikiReader } from '../application/repository-read-wiki.out-port.ts'
export type { RenameWiki } from '../application/repository-rename-wiki.out-port.ts'
export type { SaveWikiRevision } from '../application/repository-revise-wiki.out-port.ts'
export { listIssueParticipants } from '../domain/repository-issue-participants.model.ts'
export { canReadPublicRepositorySummary } from '../domain/repository-access.policy.ts'
export { canReadRepository, effectiveRepositoryPermission } from './repository-permission.schema.ts'
export {
  contributionDays,
  contributionInterval,
  contributionPeriod,
} from '../domain/repository-insights-period.model.ts'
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
} from '../domain/repository-discussion.model.ts'
export type { IssueChange } from '../domain/repository-issue.model.ts'
export {
  canReactToIssueComment,
  changeIssueComment,
  canEditIssueContent,
} from '../domain/repository-issue.model.ts'
export { mentionedAccounts } from '../domain/repository-issue-mentions.model.ts'
export { permitsIssueRelation } from '../domain/repository-issue-relation-graph-issue-relations.model.ts'
export {
  repositoryRetentionChecks,
  isValidRepositoryCreation as validRepositoryCreation,
  type RepositoryCreation,
} from '../domain/repository-definition.model.ts'
export { isUnbornVersionHistory } from '../domain/repository-version-state.model.ts'
export { issueClosureRun } from '../domain/repository-actions-workflows.model.ts'
export { commentReactionKinds } from '../domain/repository-comment-reactions.model.ts'
export type {
  CommentReaction,
  CommentReactionChange,
} from '../domain/repository-comment-reactions.model.ts'
export { retainCommentHistory } from '../domain/repository-comment-history.model.ts'
export type { CommentRevision } from '../domain/repository-comment-history.model.ts'
export type { VersionState } from '../domain/repository-version-state.model.ts'
export type {
  VersionScope,
  VersionReceipt,
  VersionStore,
  VersionReader,
} from '../application/repository-store.out-port.ts'
export type {
  InsightReader,
  InsightStore,
} from '../application/repository-read-insights.out-port.ts'
export { addVisit } from '../domain/repository-insights-traffic.model.ts'
export type { TrafficDay } from '../domain/repository-insights-traffic.model.ts'
export type { DiscussionContribution } from '../domain/repository-discussion-contribution-insights.model.ts'
export { dependencyEndpoint } from '../domain/repository-issue-relation-graph-dependency-insights.model.ts'
export type { DependencyEdge } from '../domain/repository-issue-relation-graph-dependency-insights.model.ts'
export {
  repositorySubscriptions,
  matchesSnapshotTrigger,
} from '../domain/repository-actions-automations.model.ts'
export {
  internalClosureWorkflow,
  type RunMetric,
} from '../domain/repository-actions-run-metrics.model.ts'
export { createDeliveryAttempt } from '../domain/repository-actions-delivery-attempt.model.ts'
export type {
  AttemptObservation,
  MeasuredDeliveryAttempt,
} from '../domain/repository-actions-delivery-attempt.model.ts'
export type { RepositoryMetadata } from '../domain/repository-metadata.model.ts'

/** The adapter persists workflow facts, not the workflow Application command. */
export type {
  ManualRun,
  WorkflowTriggerConfiguration,
} from '../domain/repository-actions-manual-workflow.model.ts'
export type {
  WorkflowStore,
  WorkflowReceipt,
} from '../application/repository-manual-workflow.out-port.ts'
export type {
  IssueContentPatch,
  IssueEditFacts,
  IssueEditTarget,
} from '../application/repository-edit-issue.out-port.ts'

export { collaborationEvent } from '../domain/repository-collaboration-event.model.ts'

export type { FollowUpStore } from '../application/repository-follow-up-store.out-port.ts'
export type { FollowUpRun } from '../domain/repository-issue-follow-up.model.ts'
export { inlineVersionUnits } from '../domain/repository-version-control-data-document.model.ts'
export type { AdditionalSite } from '../domain/repository-location-address.model.ts'
export { sitePoint, distanceInKm } from '../domain/repository-location.model.ts'
export type { ContentBlock } from '../domain/repository-version-control-blocks.model.ts'

export type { Appointment } from '../domain/repository-actions-appointment.model.ts'
export type { AppointmentStore } from '../application/repository-appointment-store.out-port.ts'
export type { AnnouncementStore } from '../application/repository-announcement-store.out-port.ts'
export type { Announcement } from '../domain/repository-content-announcement.model.ts'
export type { RestrictedAnnouncementStore } from '../application/repository-manage-restricted-announcement.out-port.ts'
export type { RestrictedAnnouncement } from '../domain/repository-content-restricted-announcement.model.ts'
export {
  changeRepositoryPublication,
  nextGovernanceVersion,
  matchesRepositoryCreation,
  matchesRepositoryMove,
  transferRepositoryOwnership,
} from '../domain/repository-governance.model.ts'
export {
  acceptsRepositoryScope,
  changeDirectGrant,
  changeRepositoryTeamGrant,
  repositoryTeamChange,
  repositoryTeamDirectory,
} from '../domain/repository-grants.policy.ts'
export {
  activityWindow,
  compareRepositoryActivity,
  compareStarredRepositories,
  rankPopularRepositories,
} from '../domain/repository-star.model.ts'
export { mayWriteWiki, sameWikiRevision, sameWikiRename } from '../domain/repository-wiki.model.ts'
export {
  canListRepository,
  compareRepositoryNames,
  repositoryCollaborators,
  repositoryDisclosure,
} from '../domain/repository-directory.model.ts'
export {
  acceptIssueChange,
  canChangeIssue,
  matchesIssueTarget,
  releaseIssueAssignments,
  planIssueChange,
} from '../domain/repository-issue-work-state.model.ts'

export {
  issueCommentAccess,
  issueCommentActivity,
  issueCreatedEvent,
  issueCreationAccess,
  issueCreationIdentity,
  planIssueComment,
  planIssueCreation,
  resolveIssueCreationBlock,
} from '../domain/repository-issue-publication.model.ts'
export { organizationMapRow } from '../domain/repository-location-organization-map.model.ts'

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
export type { SaveLabel } from '../application/repository-metadata.out-port.ts'
export type { Label, ReadLabels } from '../application/repository-read-labels.out-port.ts'
export type { SaveMilestone } from '../application/repository-metadata.out-port.ts'
export type { ReadMilestones } from '../application/repository-read-milestones.out-port.ts'
export type { SetVisibility } from '../../../core/authorization/authorization-visibility.core.ts'
export type { Transfer } from '../application/repository-transfer-repository.out-port.ts'
export type { StarReader } from '../application/repository-read-stars.out-port.ts'
export type { SetStar } from '../application/repository-set-star.out-port.ts'
export type { WikiReader } from '../application/repository-read-wiki.out-port.ts'
export type { RenameWiki } from '../application/repository-rename-wiki.out-port.ts'
export type { SaveWikiRevision } from '../application/repository-revise-wiki.out-port.ts'
export { listIssueParticipants } from '../domain/repository-issue-participants.service.ts'
export { canReadPublicRepositorySummary } from '../domain/repository-access.policy.ts'
export { canReadRepository, effectiveRepositoryPermission } from './repository-permission.schema.ts'
export {
  contributionDays,
  contributionInterval,
  contributionPeriod,
} from '../domain/repository-insights-period.vo.ts'
export {
  answerPublication,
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
} from '../domain/repository-discussion.aggregate.ts'
export type { IssueChange } from '../domain/repository-issue.aggregate.ts'
export {
  canReactToIssueComment,
  changeIssueComment,
  canEditIssueContent,
} from '../domain/repository-issue.aggregate.ts'
export { mentionedAccounts } from '../domain/repository-issue-mentions.service.ts'
export { permitsIssueRelation } from '../domain/repository-issue-relation-graph-issue-relations.service.ts'
export {
  repositoryRetentionChecks,
  isValidRepositoryCreation as validRepositoryCreation,
  type RepositoryCreation,
} from '../domain/repository-definition.factory.ts'
export { isUnbornVersionHistory } from '../domain/repository-version-state.aggregate.ts'
export { issueClosureRun } from '../domain/repository-actions-workflows.aggregate.ts'
export {
  commentReactionKinds,
  summarizeReactions,
} from '../domain/repository-comment-reactions.vo.ts'
export type {
  CommentReaction,
  CommentReactionChange,
} from '../domain/repository-comment-reactions.vo.ts'
export { retainCommentHistory } from '../domain/repository-comment-history.entity.ts'
export type { CommentRevision } from '../domain/repository-comment-history.entity.ts'
export type { VersionState } from '../domain/repository-version-state.aggregate.ts'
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
export { addVisit } from '../domain/repository-insights-traffic.service.ts'
export type { TrafficDay } from '../domain/repository-insights-traffic.service.ts'
export type { DiscussionContribution } from '../domain/repository-discussion-contribution-insights.service.ts'
export { dependencyEndpoint } from '../domain/repository-issue-relation-graph-dependency-insights.service.ts'
export type { DependencyEdge } from '../domain/repository-issue-relation-graph-dependency-insights.service.ts'
export {
  repositorySubscriptions,
  matchesSnapshotTrigger,
} from '../domain/repository-actions-automations.service.ts'
export {
  internalClosureWorkflow,
  type RunMetric,
} from '../domain/repository-actions-run-metrics.service.ts'
export { createDeliveryAttempt } from '../domain/repository-actions-delivery-attempt.entity.ts'
export type {
  AttemptObservation,
  MeasuredDeliveryAttempt,
} from '../domain/repository-actions-delivery-attempt.entity.ts'
export type { RepositoryMetadata } from '../domain/repository-metadata.vo.ts'

/** The adapter persists workflow facts, not the workflow Application command. */
export type {
  ManualRun,
  WorkflowTriggerConfiguration,
} from '../domain/repository-actions-manual-workflow.policy.ts'
export type {
  WorkflowStore,
  WorkflowReceipt,
} from '../application/repository-manual-workflow.out-port.ts'
export type {
  IssueContentPatch,
  IssueEditFacts,
  IssueEditTarget,
} from '../application/repository-edit-issue.out-port.ts'

export { collaborationEvent } from '../domain/repository-collaboration-event.event.ts'

export type { FollowUpStore } from '../application/repository-follow-up-store.out-port.ts'
export type { FollowUpRun } from '../domain/repository-issue-follow-up.service.ts'
export { inlineVersionUnits } from '../domain/repository-version-control-data-document.entity.ts'
export type { AdditionalSite } from '../domain/repository-location-address.vo.ts'
export { sitePoint, distanceInKm } from '../domain/repository-location.vo.ts'
export type { ContentBlock } from '../domain/repository-version-control-blocks.vo.ts'

export type { Appointment } from '../domain/repository-actions-appointment.aggregate.ts'
export type { AppointmentStore } from '../domain/repository-actions-appointment.repository.ts'
export type { AnnouncementStore } from '../domain/repository-content-announcement.repository.ts'
export type { Announcement } from '../domain/repository-content-announcement.aggregate.ts'
export type { RestrictedAnnouncementStore } from '../application/repository-manage-restricted-announcement.out-port.ts'
export type { RestrictedAnnouncement } from '../domain/repository-content-restricted-announcement.policy.ts'
export {
  changeRepositoryPublication,
  nextGovernanceVersion,
  matchesRepositoryCreation,
  matchesRepositoryMove,
  transferRepositoryOwnership,
} from '../domain/repository-governance.policy.ts'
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
} from '../domain/repository-star.service.ts'
export {
  mayWriteWiki,
  sameWikiRevision,
  sameWikiRename,
} from '../domain/repository-wiki.aggregate.ts'
export {
  canListRepository,
  compareRepositoryNames,
  repositoryCollaborators,
  repositoryDisclosure,
} from '../domain/repository-directory.service.ts'
export {
  acceptIssueChange,
  canChangeIssue,
  matchesIssueTarget,
  releaseIssueAssignments,
  planIssueChange,
} from '../domain/repository-issue-work-state.policy.ts'

export {
  issueCommentAccess,
  issueCommentActivity,
  issueCreatedEvent,
  issueCreationAccess,
  issueCreationIdentity,
  planIssueComment,
  planIssueCreation,
  resolveIssueCreationBlock,
} from '../domain/repository-issue-publication.policy.ts'
export { organizationMapRow } from '../domain/repository-location-organization-map.service.ts'

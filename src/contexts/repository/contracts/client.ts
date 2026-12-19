import { isAssignedTo } from '../../iam/contracts/index.ts'
import { selectIssueView as selectAuthorizedIssues } from '../domain/issue/select-issue-view.ts'

/** The source supplies authorized Issues. Assignment filters that set without granting access. */
export const selectIssueView = selectAuthorizedIssues.bind(null, isAssignedTo)

export {
  parseResourceNumber,
  repositoryPath,
  type RepositoryItemLocation,
} from '../../../core/resource/location.ts'
export type { ManageIssueCommand } from '../application/ports/in/issue/manage-issue.ts'
export type { NamedAccessCommand } from '../application/ports/out/access/named-access.ts'
export type { DiscussionCommand } from '../application/ports/out/discussion/manage-discussions.ts'
export type { LabelWrite } from '../application/ports/out/label/manage-labels.ts'
export type { Label } from '../application/ports/out/label/read-labels.ts'
export type { MilestoneWrite } from '../application/ports/out/milestone/manage-milestones.ts'
export type { Milestone } from '../application/ports/out/milestone/read-milestones.ts'
export type { StarredRepository } from '../application/ports/out/star/read-stars.ts'
export type { WikiEdit } from '../application/ports/out/wiki/revise-wiki.ts'
export { isIssueCloseReason, type CloseReason } from '../domain/issue/issue.ts'
export type { IssueView } from '../domain/issue/select-issue-view.ts'
export type { ActivityInput, ActivityLocation, ActivityResult } from './activity.ts'
export type { LabelTarget } from '../domain/label/label.ts'
export { repositoryAddress } from '../domain/location/address.ts'
export type { WorkflowRun, Issue, IssueEvidence, IssueRelation, WorkflowId } from './index.ts'
export { findWorkflow, repositoryWorkflows } from '../domain/actions/workflows.ts'

export { commentReactionKinds } from '../domain/repository/comment-reactions.ts'
export type {
  CommentReaction,
  CommentReactionKind,
} from '../domain/repository/comment-reactions.ts'

export type { CommentRevision } from '../domain/repository/comment-history.ts'

export type {
  VersionCommand,
  VersionScope,
  VersionView,
} from '../application/ports/out/version-control/store.ts'

export { historySteps } from '../domain/version-control/commits/history-steps.ts'
export { hasBranchHead, type CommittedBranch } from '../domain/version-control/branches/branch.ts'
export {
  draftLabelCopies,
  readBlockDocument,
  referenceKey,
  isValidBlockReference as validReference,
  type BlockReference,
  type ContentBlock,
} from '../domain/version-control/commits/blocks.ts'
export {
  dataFormats,
  isValidDataSource as validDataSource,
  type DataFormat,
} from '../domain/version-control/commits/data-document.ts'
export { compareCommits } from '../domain/version-control/commits/commit.ts'

export { summarizeVersionHistory } from '../domain/version-control/commits/version-insights.ts'

export {
  versionWindow,
  versionGraph,
  summarizeVersionPulse,
  reachableVersionHistory,
} from '../domain/version-control/commits/version-insights.ts'
export type { VersionWeek } from '../domain/version-control/commits/version-insights.ts'

export { trafficSections, type TrafficSection } from '../domain/traffic/traffic.ts'
export {
  communityStandards,
  securityPolicies,
} from '../domain/version-control/commits/community-standards.ts'

export { commitParents } from '../domain/version-control/commits/commit.ts'

export type { WorkflowCommand } from '../application/ports/out/actions/manual-workflow.ts'
export { repositoryAutomations } from '../domain/actions/automations.ts'
export { snapshotWorkflow, type ManualRun } from '../domain/actions/manual-workflow.ts'

export { attemptTiming, isAttemptTime } from '../domain/actions/attempt-timing.ts'
export { publicMetrics } from '../domain/actions/public-metrics.ts'
export { reviewDependencies } from '../domain/issue-relation-graph/dependency-insights.ts'
export { maximumAdditionalSites } from '../domain/location/address.ts'
export { distanceInKm } from '../domain/location/location.ts'
export { coordinates } from '../../../core/resource/coordinates.ts'

export type { NoticeState } from '../domain/inbox/notice-state.ts'

export type {
  AssignmentNotice,
  InboxCursor,
  InboxFilter,
  InboxGroup,
  InboxSort,
  InboxView,
  NotificationFilters,
  NotificationPanel,
  NotificationRepository,
} from './index.ts'

export { isInboxCursor } from './inbox-cursor.ts'

export type { WatchPolicy, WatchKind } from '../domain/subscription/repository-watch.ts'

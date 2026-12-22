import { readAddressContract } from './repository-read-address.contract.ts'

export function repositoryApiPath(owner: string, repo: string) {
  return readAddressContract.http.path
    .replace('$owner', encodeURIComponent(owner))
    .replace('$repo', encodeURIComponent(repo))
    .replace(/\/$/, '')
}
export { parseWorkReference } from '../domain/repository-work-number.vo.ts'
export { permitsDirectRole } from '../domain/repository-grants.policy.ts'
export { repositoryPathName } from '../../../core/resource/resource-location.core.ts'
export {
  parseResourceNumber,
  repositoryPath,
  type RepositoryItemLocation,
} from './repository-public.api.ts'
export type { ManageIssueCommand } from '../ports/inbound/repository-manage-issue.in-port.ts'
export type { NamedAccessCommand } from '../ports/outbound/repository-named-access.out-port.ts'
export type { DiscussionCommand } from '../domain/repository-discussion.aggregate.ts'

export type { LabelWrite } from '../ports/outbound/repository-metadata.out-port.ts'
export type { Label } from '../ports/outbound/repository-read-labels.out-port.ts'
export type { MilestoneWrite } from '../ports/outbound/repository-metadata.out-port.ts'
export type { Milestone } from '../ports/outbound/repository-read-milestones.out-port.ts'
export type { StarredRepository } from '../ports/outbound/repository-read-stars.out-port.ts'
export type { WikiEdit } from '../ports/outbound/repository-revise-wiki.out-port.ts'
export { isIssueCloseReason, type CloseReason } from '../domain/repository-issue.aggregate.ts'
export {
  issueViews,
  selectIssueView,
  type IssueView,
} from '../domain/repository-issue-select-issue-view.service.ts'
export type { LabelTarget } from '../domain/repository-label.entity.ts'
export { maximumAdditionalSites } from '../domain/repository-location-address.vo.ts'
export type { Issue, IssueEvidence, IssueRelation, WorkflowId } from './repository-public.api.ts'
export {
  findWorkflow,
  repositoryWorkflows,
} from '../domain/repository-actions-workflows.aggregate.ts'
export { commentReactionKinds } from '../domain/repository-comment-reactions.vo.ts'
export type {
  CommentReactionChange,
  CommentReactionKind,
} from '../domain/repository-comment-reactions.vo.ts'
export type { CommentChange, CommentRevision } from '../domain/repository-comment-history.entity.ts'
export type {
  VersionCommand,
  VersionScope,
  VersionView,
} from '../ports/outbound/repository-store.out-port.ts'
export { historySteps } from '../domain/repository-version-control-history-steps.service.ts'
export {
  hasBranchHead,
  type CommittedBranch,
} from '../domain/repository-version-control-branch.entity.ts'
export {
  draftLabelCopies,
  readBlockDocument,
  referenceKey,
  isValidBlockReference as validReference,
  type BlockReference,
  type ContentBlock,
} from '../domain/repository-version-control-blocks.vo.ts'
export {
  dataFormats,
  isValidDataSource as validDataSource,
  type DataFormat,
} from '../domain/repository-version-control-data-document.entity.ts'
export {
  compareCommits,
  commitParents,
} from '../domain/repository-version-control-commit.entity.ts'
export {
  summarizeVersionHistory,
  versionWindow,
  versionGraph,
  summarizeVersionPulse,
  reachableVersionHistory,
} from '../domain/repository-version-control-version-insights.service.ts'

export type { VersionWeek } from '../domain/repository-version-control-version-insights.service.ts'
export {
  trafficSections,
  type TrafficSection,
} from '../domain/repository-insights-traffic.service.ts'
export {
  communityStandards,
  securityPolicies,
} from '../domain/repository-version-control-community-standards.specification.ts'

export type { WorkflowCommand } from '../ports/outbound/repository-manual-workflow.out-port.ts'

export {
  snapshotWorkflow,
  type ManualRun,
} from '../domain/repository-actions-manual-workflow.policy.ts'
export { attemptTiming, isAttemptTime } from '../domain/repository-actions-attempt-timing.vo.ts'
export { publicMetrics } from '../domain/repository-actions-public-metrics.service.ts'
export { reviewDependencies } from '../domain/repository-issue-relation-graph-dependency-insights.service.ts'

export { coordinates, distanceInKm, sitePoint } from '../domain/repository-location.vo.ts'

/** Named repository operations shared by transport adapters. Keep deferred entry points separate. */
export { manageAccessForActor } from './access/repository-manage-access.server.ts'
export { repositoryHumanActionForActor } from './actions/repository-human-action.server.ts'
export { readRepositoryActionRuns } from './actions/repository-action-runs.server.ts'
export {
  manageManualWorkflowForActor,
  readManualWorkflowForActor,
} from './actions/repository-manual-workflow.server.ts'
export { readActionsUsageForActor } from './actions/repository-read-actions-usage.server.ts'
export {
  performActivity,
  listEligibleRepositoryActivities,
  readOwnRepositoryActivity,
} from './repository-activity.server.ts'
export {
  contributionDetailsForActor,
  contributionSummaryForActor,
  repositoryContributors,
} from './contribution/repository-read-contributions.server.ts'
export { manageDiscussionsForActor } from './discussion/repository-manage-discussions.server.ts'
export { readDiscussionsForActor } from './discussion/repository-read-discussions.server.ts'
export { readSourceInsightsForActor } from './insights/repository-read-source-insights.server.ts'
export { recognizeIssueTemplateForActor } from './issue/repository-recognize-issue-template.server.ts'
export { performFollowUp } from './issue/repository-follow-up.server.ts'
export { listIssuesForActor } from './issue/repository-list-issues.server.ts'
export { manageIssueEvidenceForActor } from './issue/repository-manage-issue-evidence.server.ts'
export { manageIssueRelationsForActor } from './issue/repository-manage-issue-relations.server.ts'
export { manageLabelsForActor } from './label/repository-manage-labels.server.ts'
export { readLabelsForActor } from './label/repository-read-labels.server.ts'
export { readLocationForActor } from './location/repository-read-location.server.ts'
export { manageMilestonesForActor } from './milestone/repository-manage-milestones.server.ts'
export { readMilestonesForActor } from './milestone/repository-read-milestones.server.ts'
export { readPulseForActor } from './pulse/repository-read-pulse.server.ts'
export { manageRepositoryForActor } from './repository/repository-manage-repository.server.ts'
export { readPublicRepositorySummary } from './repository/repository-read-public-container.server.ts'
export {
  createRepository,
  listRepositoriesForActor,
} from './repository/repository-repositories.server.ts'
export { setRepositoryVisibilityForActor } from './repository/repository-set-visibility.server.ts'
export { transferRepositoryForActor } from './repository/repository-transfer-repository.server.ts'
export {
  readPopularRepositoryProjectionForActor,
  readRepositoryRowsProjectionForActor,
  readStarsForActor,
} from './star/repository-read-stars.server.ts'
export {
  readStarListsForActor,
  setStarForActor,
  updateStarListForActor,
} from './star/repository-set-star.server.ts'
export { observeVisitForActor } from './traffic/repository-observe-visit.server.ts'
export { manageVersionControlForActor } from './version-control/repository-manage-version-control.server.ts'
export {
  readVersionControlForActor,
  readVersionResourceForActor,
} from './version-control/repository-read-version-control.server.ts'
export { readWikiForActor } from './wiki/repository-read-wiki.server.ts'
export { renameWikiForActor } from './wiki/repository-rename-wiki.server.ts'
export { reviseWikiForActor } from './wiki/repository-revise-wiki.server.ts'

export { browseResourcesForActor } from './browse/repository-browse-resources.server.ts'

export { readInboxForActor } from './inbox/repository-read-inbox.server.ts'

export { setNoticeStateForActor } from './inbox/repository-set-notice-state.server.ts'

export { repositorySubscriptionForActor } from './subscription/repository-subscription.server.ts'
export { suggestStepsForActor } from './version-control/repository-suggest-steps.server.ts'

export { appointmentForActor } from './actions/repository-appointment.server.ts'

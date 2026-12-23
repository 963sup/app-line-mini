/** Named repository operations shared by transport adapters. Keep deferred entry points separate. */
export { manageAccessForActor } from './access/repository-manage-access.server.ts'

export { readRepositoryActionRuns } from './actions/repository-action-runs.server.ts'
export {
  deleteActionRunForActor,
  manageManualWorkflowForActor,
  readManualWorkflowForActor,
} from './actions/repository-manual-workflow.server.ts'
export { readActionsUsageForActor } from './actions/repository-read-actions-usage.server.ts'

export {
  contributionDetailsForActor,
  contributionSummaryForActor,
  repositoryContributors,
} from './contribution/repository-read-contributions.server.ts'
export {
  manageDiscussionsForActor,
  readDiscussionsForActor,
} from './discussion/repository-discussions.server.ts'
export { readSourceInsightsForActor } from './insights/repository-read-source-insights.server.ts'
export { recognizeIssueTemplateForActor } from './issue/repository-recognize-issue-template.server.ts'
export { performFollowUp } from './issue/repository-follow-up.server.ts'
export { listIssuesForActor } from './issue/repository-list-issues.server.ts'
export { manageIssueEvidenceForActor } from './issue/repository-manage-issue-evidence.server.ts'
export { manageIssueRelationsForActor } from './issue/repository-manage-issue-relations.server.ts'
export {
  manageLabelsForActor,
  manageMilestonesForActor,
  readLabelsForActor,
  readMilestonesForActor,
} from './repository/repository-classifications.server.ts'
export { readLocationForActor } from './location/repository-read-location.server.ts'
export { readPulseForActor } from './pulse/repository-read-pulse.server.ts'
export {
  manageRepositoryForActor,
  readPublicRepositorySummary,
  createRepository,
  listRepositoriesForActor,
  setRepositoryVisibilityForActor,
  transferRepositoryForActor,
} from './repository/repository-repositories.server.ts'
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
export {
  readWikiForActor,
  renameWikiForActor,
  reviseWikiForActor,
} from './wiki/repository-wiki.server.ts'

export { browseResourcesForActor } from './browse/repository-browse-resources.server.ts'

export {
  markNotificationsReadForActor,
  readInboxForActor,
  setNoticeStateForActor,
} from './inbox/repository-inbox.server.ts'

export { repositorySubscriptionForActor } from './subscription/repository-subscription.server.ts'
export { suggestStepsForActor } from './version-control/repository-suggest-steps.server.ts'

export { appointmentForActor } from './actions/repository-appointment.server.ts'
export { readAddressForActor } from './repository/repository-read-address.server.ts'
export { publicationsForActor } from './repository/repository-publications.server.ts'
export {
  pullFactsForActor,
  revisionFactsForActor,
  forkPageForActor,
  selectedPulls,
} from './version-control/repository-read-version-page.server.ts'

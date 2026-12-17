/** Named account operations shared by transport adapters. Keep deferred entry points separate. */
export { listAddressesForActor } from './addresses/list-addresses.server.ts'
export { listMyAccountsForActor } from './directory/list-my-accounts.server.ts'
export { readAccountForActor } from './directory/read-account.server.ts'
export { setFollowForActor } from './follow/set-follow.server.ts'
export { gistsForActor } from './gists/gists.server.ts'
export { readGovernanceForActor } from './governance/read-governance.server.ts'
export { manageOwnersForActor } from './ownership/manage-owners.server.ts'
export { readPublicProfileForActor } from './profile/read-public-profile.server.ts'
export { changeUserProfile } from './profile/user-profile.server.ts'
export { slugsForActor } from './slugs/slugs.server.ts'
export { sponsorsForActor } from './sponsors/sponsors.server.ts'
export { manageTeamsForActor } from './team/manage-teams.server.ts'
export {
  changeUsernameForActor,
  readManagedUsername,
  resolveUsernameForActor,
} from './username/username.server.ts'
export { manageGroupBindingForActor } from './group-binding/manage-group-binding.server.ts'

export { listGlobalResourcesForActor } from './all/list-global-resources.server.ts'

export { searchResourcesForActor } from './search/search-resources.server.ts'

export { discussionAnnouncementReadForActor } from './read-receipt/discussion-announcement-read.server.ts'

export { sourceReminderForActor } from './reminder/source-reminder.server.ts'
export { publicAccountSummary } from './directory/read-public-summary.server.ts'

export { workPreferenceForActor } from './profile/work-preference.server.ts'

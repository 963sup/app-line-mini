export { affiliationChange } from '../domain/relationship/affiliation.ts'
export { nextLinkVersions } from '../domain/relationship/repository-links.ts'
export type { InvitationCommand } from '../application/ports/in/grant/invitations.ts'
export type { AccessInvitation } from '../domain/relationship/invitation.ts'
export { mayManageOwners } from '../domain/relationship/ownership.ts'

/** Pure IAM policies used by source adapters with the current authorization facts. */
export { repositoryTeamIncarnations } from '../domain/relationship/permission.ts'
export { evaluateResourceOwnerAccess } from '../domain/relationship/access-owner.ts'
export {
  effectiveMembership,
  enterpriseMembershipTeams,
  isAccountMember,
} from '../domain/relationship/membership.ts'

export type { IdentityDeletionDelivery } from '../application/ports/out/identity/delete-firebase-identity.ts'
export type { AccountAccess } from '../application/ports/out/directory/read-account.ts'
export type { SetFollow } from '../application/ports/out/follow/set-follow.ts'
export type { ProfileRead } from '../application/ports/out/profile/read-public-profile.ts'
export { compatibleTeams, disclosedTeams } from '../domain/account/team.ts'
export type { Team } from '../domain/account/team.ts'
export { canFollowProfile } from '../domain/follow/follow.ts'
export type { OwnershipFacts } from '../domain/relationship/ownership.ts'
export { governedAccountKind } from '../domain/relationship/governance-namespace.ts'
export { initialGovernance, type GovernanceState } from '../domain/account/governance-state.ts'
export { preservesOwner } from '../domain/relationship/ownership.ts'
export {
  governanceCreationKind,
  permitsGovernancePatch,
  type GovernedAccount,
} from '../domain/account/governed-account.ts'
export { canEstablishEnterprise } from '../domain/account/organization.ts'
export type { Organization } from '../domain/account/organization.ts'
export type { RepositoryBasePermission } from '../domain/relationship/role.ts'
export type { User } from '../domain/account/user.ts'
export { activeProfileStatus } from '../domain/profile/status.ts'
export type { ProfileStatus, ProfileStatusCommand } from '../domain/profile/status.ts'
export type { GistLibrary } from '../application/ports/out/gist/gist-library.ts'
export type { Gist } from '../domain/gist/gist.ts'
export { resolveLineBinding } from '../domain/identity/line-binding.ts'
export type { SponsorPages } from '../application/ports/out/sponsors/sponsor-pages.ts'
export type { SponsorAccount, SponsorProfile } from '../domain/sponsors/sponsor-page.ts'

export { isInterfaceLocale, interfaceLocales } from '../domain/profile/interface-locale.ts'
export type { InterfaceLocale, InterfaceLocaleCommand } from '../domain/profile/interface-locale.ts'
export type { UsernameStore } from '../application/ports/out/username/username-store.ts'
export type { UsernameTarget, UsernameReceipt } from '../domain/username/username.ts'
export type {
  RegistrationStore,
  RegistrationStep,
} from '../application/ports/out/identity/register-line.ts'
export type { SlugStore } from '../application/ports/out/username/slug-store.ts'
export { slugTarget, type ChildScope } from '../domain/username/address.ts'
export {
  advancesGroupEvidence,
  canConsumeGroupLookup,
  hasRemainedPresentSinceLookup as presentSinceLookup,
} from '../domain/group-binding/group-evidence.ts'
export { activateGroupBinding, type GroupBinding } from '../domain/group-binding/resource-group.ts'
export type { LineBindingInput } from '../application/ports/in/ownership/group-settings.ts'
export type { GroupBindingSettings } from '../application/ports/out/ownership/group-binding-settings.ts'

export { reminderTargetParts } from '../domain/reminder/source-reminder.ts'

export type { SourceReminder, SourceReminderTarget } from '../domain/reminder/source-reminder.ts'
export { initialAddress } from '../domain/username/address.ts'
export { decideProfileStatus, visibleProfileStatus } from '../domain/profile/status.ts'
export {
  changedIds,
  teamAccessChanges,
  retainedTeams,
  accessChangeRecipients,
  membershipDirectory,
} from '../domain/account/governed-account.ts'
export {
  selectedActivityDestination,
  activePrivateDestination,
  ownsLineBinding,
  privatePreferenceChange,
  isValidObservationTime as validObservationTime,
  type PrivateDestination,
} from '../domain/identity/line-binding.ts'
export type { ChatLink, ChatLinkStore } from '../application/ports/out/identity/chat-link.ts'

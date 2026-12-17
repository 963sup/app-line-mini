export type { InvitationCommand } from '../application/ports/in/grant/invitations.ts'
export type { AccessInvitation } from '../domain/relationship/invitation.ts'
export { mayManageOwners } from '../domain/relationship/ownership.ts'

/** Pure IAM policies used by source adapters with the current authorization facts. */
export {
  canReadPublicRepositorySummary,
  canReadRepository,
  effectiveRepositoryPermission,
  repositoryTeamIncarnations,
} from '../domain/relationship/permission.ts'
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
export type { Team } from '../domain/relationship/team.ts'
export { canFollowProfile } from '../domain/follow/follow.ts'
export type { OwnershipFacts, GovernanceState } from '../domain/relationship/ownership.ts'
export { governedAccountKind } from '../domain/relationship/governance-namespace.ts'
export { initialGovernance, preservesOwner } from '../domain/relationship/ownership.ts'
export {
  governanceCreationKind,
  permitsGovernancePatch,
  type GovernedAccount,
} from '../domain/ownership/governed-account.ts'
export { canEstablishEnterprise } from '../domain/organization/organization.ts'
export type { Organization } from '../domain/organization/organization.ts'
export type { RepositoryBasePermission } from '../domain/relationship/role.ts'
export type { User } from '../domain/user/user.ts'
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
  activateGroupBinding,
  presentSinceLookup,
} from '../domain/group-binding/group-binding.ts'
export type { GroupBinding, LineBindingInput } from '../domain/group-binding/group-binding.ts'
export type { GroupBindingSettings } from '../application/ports/out/group-binding/group-binding-settings.ts'

export { reminderTargetParts } from '../domain/reminder/source-reminder.ts'

export type { SourceReminder, SourceReminderTarget } from '../domain/reminder/source-reminder.ts'
export { initialAddress } from '../domain/username/address.ts'
export { decideProfileStatus, visibleProfileStatus } from '../domain/profile/status.ts'
export {
  changedIds,
  teamAccessChanges,
  retainedTeams,
  accessChangeRecipients,
  affiliationChange,
  membershipDirectory,
} from '../domain/ownership/governed-account.ts'
export {
  activePrivateDestination,
  ownsLineBinding,
  privatePreferenceChange,
  validObservationTime,
  type PrivateDestination,
} from '../domain/identity/line-binding.ts'

export type { WorkPreferenceStore } from '../application/ports/out/profile/work-preference.ts'

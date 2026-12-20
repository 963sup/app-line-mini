import type { RefObject } from 'react'
import { ProfileStatusEditor } from './account-profile-status.view'
import { useOwnPublicProfile } from './account-public-profile.view'

/** Open the existing status operation without changing route or loading unrelated profile features. */
export function OwnProfileStatusDialog({
  subject,
  organizations,
  onDismiss,
  finalFocus,
}: {
  subject: string
  organizations: ReadonlyArray<{ id: string; name: string }>
  onDismiss: () => void
  finalFocus: RefObject<HTMLElement | null>
}) {
  const { profileQuery, refreshProfile } = useOwnPublicProfile(subject)
  return (
    <ProfileStatusEditor
      subject={subject}
      status={profileQuery.data?.profile.status}
      ready={Boolean(profileQuery.data)}
      loadError={profileQuery.error}
      retryLoad={() => void profileQuery.refetch()}
      organizations={organizations}
      refresh={refreshProfile}
      initiallyOpen
      showTrigger={false}
      finalFocus={finalFocus}
      onDismiss={onDismiss}
    />
  )
}

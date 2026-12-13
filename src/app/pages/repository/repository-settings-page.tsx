import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { Suspense } from 'react'
import { AccessInvitations } from '../../features/iam'
import { LineGroupNotifications } from '../../features/interaction'
import {
  NamedAccess,
  RepositoryAddressSettings,
  RepositorySettings,
} from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositorySettingsPage({
  panel,
  navigation,
  onTransfer,
  onDelete,
}: {
  panel?: 'access' | 'address' | 'integrations'
  navigation: ReactNode
  onTransfer: (destination: string) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const {
    subject,
    ownerId,
    repositoryId,
    name,
    address,
    addressCenter,
    addressRadiusMeters,
    description,
    governanceVersion,
    ownerSettings,
    collaborationRole,
    archived,
    visibility,
    owners,
    refreshProjects,
    refreshAfterTransfer,
  } = useRepositoryPageContext()
  if (panel === 'integrations' && !ownerSettings)
    return <p role="status">{m.cannot_manage_repository()}</p>
  if (!ownerSettings && (collaborationRole === 'maintain' || collaborationRole === 'admin'))
    return (
      <div>
        <RepositoryAddressSettings
          subject={subject}
          ownerId={ownerId}
          id={repositoryId}
          governanceVersion={governanceVersion}
          address={address}
          addressCenter={addressCenter}
          addressRadiusMeters={addressRadiusMeters}
          archived={archived}
        />
        <RepositoryAddressSettings
          subject={subject}
          ownerId={ownerId}
          id={repositoryId}
          governanceVersion={governanceVersion}
          address={description}
          archived={archived}
          field="description"
        />
        {collaborationRole === 'admin' && (
          <>
            <NamedAccess
              subject={subject}
              ownerId={ownerId}
              repositoryId={repositoryId}
              archived={archived}
            />
            <AccessInvitations
              archived={archived}
              subject={subject}
              ownerId={ownerId}
              repositoryId={repositoryId}
            />
          </>
        )}
      </div>
    )
  if (!ownerSettings) return <p role="status">{m.cannot_manage_repository()}</p>
  return (
    <div className="page-split">
      {navigation}
      <div className="repository-content grid min-w-0 gap-4">
        {panel === 'integrations' ? (
          <Suspense fallback={null}>
            <LineGroupNotifications
              key={JSON.stringify([subject, ownerId, repositoryId])}
              id="line-group-settings"
              resource={{ kind: 'Repository', id: repositoryId }}
              subject={subject}
              repositoryStatus={JSON.stringify([ownerId, archived, visibility?.visible])}
            />
          </Suspense>
        ) : panel === 'access' ? (
          <>
            <h2>Manage access</h2>
            <NamedAccess
              subject={subject}
              ownerId={ownerId}
              repositoryId={repositoryId}
              archived={archived}
            />
            <AccessInvitations
              archived={archived}
              key={JSON.stringify([subject, ownerId, repositoryId])}
              subject={subject}
              ownerId={ownerId}
              repositoryId={repositoryId}
            />
          </>
        ) : panel === 'address' ? (
          <RepositoryAddressSettings
            key={JSON.stringify([subject, ownerId, repositoryId])}
            subject={subject}
            ownerId={ownerId}
            id={repositoryId}
            governanceVersion={governanceVersion}
            address={address}
            addressCenter={addressCenter}
            addressRadiusMeters={addressRadiusMeters}
            archived={archived}
          />
        ) : (
          <>
            <RepositoryAddressSettings
              field="description"
              key={repositoryId}
              subject={subject}
              ownerId={ownerId}
              id={repositoryId}
              governanceVersion={governanceVersion}
              address={description}
              archived={archived}
            />
            <RepositorySettings
              subject={subject}
              ownerId={ownerId}
              id={repositoryId}
              governanceVersion={governanceVersion}
              name={name}
              visibility={visibility}
              owners={owners}
              archived={archived}
              onTransfer={async (destination) => {
                await refreshAfterTransfer()
                await onTransfer(destination)
              }}
              onDelete={async () => {
                await onDelete()
                await refreshProjects()
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}

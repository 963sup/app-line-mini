import { createFileRoute } from '@tanstack/react-router'
import {
  OrganizationMap,
  RepositoryLocation,
} from '../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context.model'
import {
  RepositoryNavLink,
  settingsPanels,
} from '../../layouts/repository/repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/location')({
  component: LocationPage,
})

function LocationPage() {
  const {
    subject,
    ownerId,
    repositoryId,
    owners,
    name,
    address,
    addressCenter,
    addressRadiusMeters,
    ownerSettings,
    collaborationRole,
    archived,
  } = useRepositoryPageContext()
  return (
    <section className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{m.repository_location()}</h2>
        {settingsPanels(ownerSettings, collaborationRole).includes('address') && !archived && (
          <RepositoryNavLink
            className="underline"
            to="/repositories/$ownerId/$repositoryId/settings"
            params={{ ownerId, repositoryId }}
            search={{ panel: 'address' }}
          >
            {m.location_edit()}
          </RepositoryNavLink>
        )}
      </div>
      {ownerId.startsWith('organization:') && (
        <OrganizationMap
          key={JSON.stringify([subject, ownerId, repositoryId])}
          subject={subject}
          ownerId={ownerId}
          repositoryId={repositoryId}
        />
      )}
      {address ? (
        <RepositoryLocation
          key={JSON.stringify([subject, ownerId, repositoryId, address, addressCenter])}
          scope={{ subject, ownerId, repositoryId }}
          owners={owners}
          name={name}
          address={address}
          center={addressCenter}
          radius={addressRadiusMeters}
        />
      ) : (
        <p className="ui-panel">{m.site_missing()}</p>
      )}
    </section>
  )
}

import { renderRosterIdentity } from '../../layouts/mini-app/resource-navigation'
import { PersonPicker } from '../../features/account/resources'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'
import {
  RepositoryNavLink as Link,
  settingsPanels,
  settingsSearch,
} from '../../layouts/repository/repository-navigation-entry'
import { PublicAddress } from '../account/public-address-navigation'
import * as m from '@/app/i18n/generated/messages.js'
import { Link as ProfileLink, createFileRoute, redirect } from '@tanstack/react-router'
import { VersionsPage } from './versions-page'
import { renderVersionRepository } from './version-navigation'
import { SlugSettings } from '../../features/account/slug'
import { Suspense, useState } from 'react'
import { AccessInvitations } from '../../features/iam'
import { LineGroupNotifications } from '../../features/interaction'
import {
  NamedAccess,
  RepositoryAddressSettings,
  RepositoryAdvancedSettings,
  RepositoryGeneral,
  RepositoryVisibility,
} from '../../features/repository'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/settings')({
  validateSearch: settingsSearch,
  beforeLoad: ({ location, search }) => {
    if (location.hash === 'line-group-settings' && search.panel !== 'integrations')
      throw redirect({
        to: '.',
        search: { ...search, panel: 'integrations' },
        replace: true,
        hash: '',
      })
  },
  component: RoutePage,
})

function RoutePage() {
  const repo = useRepositoryPageContext()
  const { subject, ownerId, repositoryId, archived, ownerSettings, collaborationRole } = repo
  const identity = { subject, ownerId, repositoryId }
  const scope = { ...identity, archived }
  const navigate = Route.useNavigate()
  const { panel: requested = 'general' } = Route.useSearch()
  const allowed = settingsPanels(ownerSettings, collaborationRole)
  const panel = allowed.includes(requested) ? requested : undefined
  const panels = {
    general: {
      label: m.general_nav,
      help: ownerSettings ? m.settings_general_help : m.settings_description_help,
    },
    access: {
      label: m.repository_access_nav,
      help: ownerSettings ? m.settings_access_help : m.settings_members_help,
    },
    address: { label: m.repository_workplace_nav, help: m.settings_address_help },
    geofence: { label: m.repository_geofence_nav, help: m.settings_fence_help },
    integrations: { label: m.repository_line_nav, help: m.settings_line_help },
    advanced: { label: m.repository_advanced_nav, help: m.settings_advanced_help },
  }
  return (
    <div className="page-split">
      {allowed.length > 0 && (
        <nav
          aria-label={m.repository_settings_nav()}
          className="page-subnav repository-settings-nav"
        >
          {allowed
            .filter((item) => item === 'general' || item === 'access' || item === 'advanced')
            .map((item) => (
              <Link
                key={item}
                to="."
                search={{ panel: item === 'general' ? undefined : item }}
                activeOptions={{ exact: true, explicitUndefined: true }}
                aria-current={panel === item ? 'page' : undefined}
              >
                {panels[item].label()}
              </Link>
            ))}
          <details open={panel === 'address' || panel === 'geofence' || panel === 'integrations'}>
            <summary className="cursor-pointer py-2">{m.app_integrations()}</summary>
            <div className="grid gap-1 pl-3">
              {allowed
                .filter(
                  (item) => item === 'address' || item === 'geofence' || item === 'integrations',
                )
                .map((item) => (
                  <Link
                    key={item}
                    to="."
                    search={{ panel: item }}
                    aria-current={panel === item ? 'page' : undefined}
                  >
                    {panels[item].label()}
                  </Link>
                ))}
            </div>
          </details>
        </nav>
      )}
      <div
        className="repository-content grid min-w-0 gap-4"
        key={JSON.stringify([identity, panel, ownerSettings, collaborationRole])}
      >
        <Suspense fallback={<p role="status">{m.loading()}</p>}>
          {!panel ? (
            <p role="status">{m.cannot_manage_repository()}</p>
          ) : (
            <p className="max-w-2xl text-sm text-muted-foreground">{panels[panel].help()}</p>
          )}
          {panel === 'general' && (
            <>
              <RepositoryGeneral target={repo} canRename={ownerSettings} />
              {ownerSettings && !archived && (
                <SlugSettings
                  subject={subject}
                  ownerId={ownerId}
                  id={repositoryId}
                  collection="Repository"
                  renderLink={(username, slug) => (
                    <PublicAddress username={username} collection="Repository" slug={slug} />
                  )}
                />
              )}
              {ownerSettings && <RepositoryMetadata />}
            </>
          )}
          {panel === 'access' && (
            <>
              {ownerSettings && <RepositoryVisibility target={repo} />}
              <NamedAccess
                renderIdentity={renderRosterIdentity}
                PersonPicker={PersonPicker}
                {...scope}
                renderPerson={(accountId, name) => (
                  <ProfileLink
                    to="/profile/$accountId"
                    params={{ accountId }}
                    className="font-medium text-primary hover:underline"
                  >
                    {name}
                  </ProfileLink>
                )}
              />
              <AccessInvitations
                renderIdentity={renderRosterIdentity}
                PersonPicker={PersonPicker}
                {...scope}
              />
            </>
          )}
          {(panel === 'address' || panel === 'geofence') && (
            <RepositoryAddressSettings panel={panel} target={repo} />
          )}
          {panel === 'integrations' && (
            <LineGroupNotifications
              id="line-group-settings"
              resource={{ kind: 'Repository', id: repositoryId }}
              subject={subject}
              repositoryStatus={JSON.stringify([ownerId, archived, repo.visibility?.visible])}
            />
          )}
          {panel === 'advanced' && (
            <RepositoryAdvancedSettings
              target={repo}
              onTransfer={async (destination) => {
                await repo.refreshAfterTransfer()
                await navigate({
                  to: '/repositories/$ownerId/$repositoryId/settings',
                  params: { ownerId: destination, repositoryId },
                  replace: true,
                })
              }}
              onDelete={async () => {
                await navigate({ to: '/home', replace: true })
                await repo.refreshProjects()
              }}
            />
          )}
        </Suspense>
      </div>
    </div>
  )
}

/** Defer version queries until first expansion and retain drafts while collapsed. */
function RepositoryMetadata() {
  const [opened, setOpened] = useState(false)
  return (
    <details
      className="ui-panel"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true)
      }}
    >
      <summary className="cursor-pointer font-medium">{m.repository_metadata()}</summary>
      {opened && (
        <Suspense fallback={<p role="status">{m.loading()}</p>}>
          <VersionsPage section="metadata" renderRepository={renderVersionRepository} />
        </Suspense>
      )}
    </details>
  )
}

import { RepositoryCheckInButtons } from '../../features/workforce/attendance/workforce-attendance.entry'
import type { TrafficSection } from '../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { CheckoutUpdates } from '../../features/finance/disbursement/finance-disbursement.entry'
import { isOrganizationId } from '../../../../contexts/governance/contracts/organization-client.api'

import { settingsPanels } from './repository-settings-panels.model'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { BookMarked, GitBranch, History } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import {
  RepositoryProvider,
  RepositoryRefresh,
  RepositoryStar,
  RepositoryVersionBar,
  RepositoryVisit,
  useRepositoryList,
} from '../../features/repository/repository-public.entry'
import {
  RepositoryAddress,
  RepositoryNavLink,
  RepositoryNavigation,
  useRepositoryNavigate,
} from './repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Alert, AlertDescription } from '@/interfaces/shadcn/components/ui/alert'
import { Suspense, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useMiniAppContext } from '../mini-app/mini-app-context.model'
import {
  useRefreshWatchContributors,
  useRepositoryChangeRefresh,
} from '../../workflows/repository-changes/repository-changes-public.entry'
import { RepositoryWatch } from '../../features/notification/notification-watch.entry'
import { Button } from '../../../shadcn/components/ui/button'
import { RepositoryPageContext } from './repository-context.model'

interface RepositoryLayoutProps {
  ownerId: string
  repositoryId: string
  selectedBranch?: string
  publicTitle?: string
  backLink: ReactNode
  headerActions?: ReactNode
  visit?: {
    key: string
    section: TrafficSection
  }
  renderNavigation: (showSettings: boolean) => ReactNode
  sectionNavigation: ReactNode
  children: ReactNode
}
/** Resource-specific navigation reuses the global workspace typography and surface rules. */
export function RepositoryLayout(props: RepositoryLayoutProps) {
  const session = useMiniAppContext()
  if (!session) return props.publicTitle ? <h1>{props.publicTitle}</h1> : null
  const { ownerId, repositoryId } = props
  return (
    <RepositoryAddress ownerId={ownerId} repositoryId={repositoryId}>
      <RepositoryShell {...props} subject={session.account.id} owners={session.resourceOwners} />
    </RepositoryAddress>
  )
}
function RepositoryShell({
  subject,
  owners,
  ownerId,
  repositoryId,
  selectedBranch,
  publicTitle,
  backLink,
  headerActions,
  visit,
  renderNavigation,
  sectionNavigation,
  children,
}: RepositoryLayoutProps & {
  subject: string
  owners: NonNullable<ReturnType<typeof useMiniAppContext>>['resourceOwners']
}) {
  const [editing, setEditing] = useState(false)
  const navigate = useRepositoryNavigate(useNavigate())
  const { refreshProjects, refreshAfterTransfer } = useRepositoryChangeRefresh(subject)
  const refreshContributors = useRefreshWatchContributors(subject)
  const address = useContext(RepositoryNavigation)
  const ownerName = address?.username ?? owners.find((o) => o.id === ownerId)?.name
  const query = useRepositoryList(subject, ownerId, undefined, repositoryId)
  const entry = query.data?.repositories.find((repository) => repository.id === repositoryId)

  if (query.isPending) return <p role="status">{m.loading_repository()}</p>
  if (query.isError)
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center gap-2">
          {failureText(query.error)}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {m.retry()}
          </Button>
        </AlertDescription>
      </Alert>
    )
  if (!entry && publicTitle) return <h1>{publicTitle}</h1>
  if (entry?.summaryOnly)
    return (
      <header>
        <h1>{entry.name}</h1>
        {entry.address && <p>{m.address({ address: entry.address })}</p>}
        <p>{m.repository_summary()}</p>
      </header>
    )
  if (!entry?.capabilities) return <p role="status">{m.repository_unavailable()}</p>

  return (
    <RepositoryProvider
      authorizedAt={query.dataUpdatedAt}
      revalidate={() => void query.refetch()}
      scope={{
        subject,
        ownerId,
        repositoryId,
        generation: entry.viewGeneration,
        role: entry.collaborationRole,
        canManage: entry.capabilities.ownerSettings,
      }}
    >
      {visit && (
        <Suspense fallback={null}>
          <RepositoryVisit
            key={JSON.stringify([subject, ownerId, repositoryId, visit.key])}
            scope={{ subject, ownerId, repositoryId }}
            section={visit.section}
          />
        </Suspense>
      )}
      <header className="grid min-w-0 gap-3">
        {backLink}
        <div className="flex min-w-0 flex-wrap items-center gap-2 [&>p]:order-last [&>p]:basis-full">
          <div className="flex min-w-0 flex-1 basis-full items-center gap-2 sm:basis-64">
            <BookMarked aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 wrap-anywhere text-base">
              {ownerName && <span className="text-muted-foreground">{ownerName} / </span>}
              <h1 className="inline font-semibold">{entry.name}</h1>
            </div>
            <Badge variant="outline">
              {entry.visibility?.kind === 'internal'
                ? m.repo_internal()
                : entry.visibility?.visible
                  ? m.visibility_public()
                  : m.visibility_private()}
            </Badge>
          </div>
          <RepositoryCheckInButtons
            renderCheckout={
              isOrganizationId(ownerId)
                ? (id) => (
                    <div className="order-last col-span-full" role="status">
                      <Suspense fallback={null}>
                        <CheckoutUpdates
                          immediate
                          subject={subject}
                          ids={[id]}
                          organizationId={ownerId}
                          repositoryId={repositoryId}
                          renderSource={() => null}
                        />
                      </Suspense>
                    </div>
                  )
                : undefined
            }

            subject={subject}
            ownerId={ownerId}
            repositoryId={repositoryId}
            archived={entry.archived === true}
          />
          <div className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-1 sm:gap-2">
            <RepositoryRefresh directoryReadAt={query.dataUpdatedAt} />
            <RepositoryStar subject={subject} repositoryId={repositoryId} />
            <Suspense fallback={null}>
              <RepositoryWatch
                subject={subject}
                repositoryId={repositoryId}
                refreshContributors={refreshContributors}
              />
            </Suspense>
            {headerActions}
          </div>
        </div>
        <Suspense fallback={null}>
          <RepositoryVersionBar
            scope={{ subject, ownerId, repositoryId }}
            selectedBranch={selectedBranch}
            disabled={editing}
            onBranchChange={(branch) =>
              void navigate({
                search: (previous: Record<string, unknown>) => ({ ...previous, branch }),
                hash: true,
              })
            }
            renderLinks={(branch, branches, commits) => (
              <>
                <RepositoryNavLink
                  className="inline-flex items-center gap-1 hover:underline"
                  to="/repositories/$ownerId/$repositoryId/content/branches"
                  params={{ ownerId, repositoryId }}
                  search={{ branch }}
                >
                  <GitBranch className="size-4" aria-hidden="true" />
                  {m.branches_count_nav({ count: branches })}
                </RepositoryNavLink>
                <RepositoryNavLink
                  className="inline-flex items-center gap-1 hover:underline"
                  to="/repositories/$ownerId/$repositoryId/content/commits"
                  params={{ ownerId, repositoryId }}
                  search={{ branch }}
                >
                  <History className="size-4" aria-hidden="true" />
                  {m.commits_count_nav({ count: commits })}
                </RepositoryNavLink>
              </>
            )}
          />
        </Suspense>
        {entry.address && (
          <p className="text-sm text-muted-foreground">{m.address({ address: entry.address })}</p>
        )}
      </header>
      {entry.archived && (
        <Alert role="status">
          <AlertDescription>{m.archived_repository_readonly()}</AlertDescription>
        </Alert>
      )}
      {renderNavigation(settingsPanels(entry.capabilities).length > 0)}
      <RepositoryPageContext.Provider
        value={{
          setEditing,
          subject,
          ownerId,
          repositoryId,
          name: entry.name,
          address: entry.address,
          addressCenter: entry.addressCenter,
          additionalSites: entry.additionalSites,
          addressRadiusMeters: entry.addressRadiusMeters,
          description: entry.description,
          governanceVersion: entry.governanceVersion ?? 0,
          visibility: entry.visibility,
          ...entry.capabilities,
          archived: entry.archived === true,
          owners,
          refreshProjects,
          refreshAfterTransfer,
        }}
      >
        {sectionNavigation}
        <div className="repository-content grid min-w-0 gap-4">{children}</div>
      </RepositoryPageContext.Provider>
    </RepositoryProvider>
  )
}

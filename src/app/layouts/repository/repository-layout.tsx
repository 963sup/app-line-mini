import * as m from '@/app/i18n/generated/messages.js'
import { isOrganizationId } from '../../../contexts/account/contracts/client'
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert'
import { Suspense, type ReactNode } from 'react'
import { failureText } from '@/app/feedback/failure-text'
import { useMiniAppContext } from '../workspace/workspace-context'
import { useRepositoryChangeRefresh } from '../../workflows/repository-changes'
import { RepositoryWatch } from '../../features/notification'
import {
  useRepositoryList,
  RepositoryStar,
  RepositoryAttendanceButtons,
  RepositoryVisit,
} from '../../features/repository'
import { Button } from '../../../shadcn/components/ui/button'
import { RepositoryPageContext } from './repository-context'

interface RepositoryLayoutProps {
  ownerId: string
  repositoryId: string
  publicTitle?: string
  backLink: ReactNode
  headerActions?: ReactNode
  visit?: {
    key: string
    section: import('../../../contexts/repository/contracts/client.ts').TrafficSection
  }
  renderNavigation: (showSettings: boolean, ownerSettings: boolean) => ReactNode
  sectionNavigation: ReactNode
  children: ReactNode
}
/** Resource-specific navigation reuses the global workspace typography and surface rules. */
export function RepositoryLayout(props: RepositoryLayoutProps) {
  const session = useMiniAppContext()
  if (!session) return props.publicTitle ? <h1>{props.publicTitle}</h1> : null
  return <RepositoryShell {...props} subject={session.account.id} owners={session.resourceOwners} />
}
function RepositoryShell({
  subject,
  owners,
  ownerId,
  repositoryId,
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
  const { refreshProjects, refreshAfterTransfer } = useRepositoryChangeRefresh(subject)
  const query = useRepositoryList(subject, ownerId, undefined, repositoryId)
  const entry = query.data?.repositories.find((repository) => repository.id === repositoryId)
  const canManage = query.data?.canCreate === true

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
  if (!entry) return <p role="status">{m.repository_unavailable()}</p>

  return (
    <>
      {visit && (
        <Suspense fallback={null}>
          <RepositoryVisit
            key={JSON.stringify([subject, ownerId, repositoryId, visit.key])}
            scope={{ subject, ownerId, repositoryId }}
            section={visit.section}
          />
        </Suspense>
      )}
      <header className="grid gap-2">
        {backLink}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="min-w-0 basis-full sm:basis-auto sm:mr-2">{entry.name}</h1>
          <Suspense fallback={null}>
            <RepositoryWatch subject={subject} repositoryId={repositoryId} />
          </Suspense>
          <RepositoryStar subject={subject} repositoryId={repositoryId} />
          {headerActions}
          {isOrganizationId(ownerId) && (
            <RepositoryAttendanceButtons
              key={JSON.stringify([subject, ownerId, repositoryId])}
              subject={subject}
              ownerId={ownerId}
              repositoryId={repositoryId}
              archived={entry.archived === true}
            />
          )}
        </div>
        {entry.address && (
          <p className="text-sm text-muted-foreground">{m.address({ address: entry.address })}</p>
        )}
      </header>
      {entry.archived && (
        <Alert role="status">
          <AlertDescription>{m.archived_repository_readonly()}</AlertDescription>
        </Alert>
      )}
      {renderNavigation(
        canManage || entry.collaborationRole === 'admin' || entry.collaborationRole === 'maintain',
        canManage,
      )}
      <RepositoryPageContext.Provider
        value={{
          subject,
          ownerId,
          repositoryId,
          name: entry.name,
          address: entry.address,
          addressCenter: entry.addressCenter,
          addressRadiusMeters: entry.addressRadiusMeters,
          description: entry.description,
          governanceVersion: entry.governanceVersion ?? 0,
          visibility: entry.visibility,
          ownerSettings: canManage,
          collaborationRole: entry.collaborationRole,
          canManage: canManage || Boolean(entry.collaborationRole),
          archived: entry.archived === true,
          owners,
          refreshProjects,
          refreshAfterTransfer,
        }}
      >
        {sectionNavigation}
        <div className="repository-content grid min-w-0 gap-4">{children}</div>
      </RepositoryPageContext.Provider>
    </>
  )
}

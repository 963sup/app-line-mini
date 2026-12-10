import { RepositoryRows } from '../../features/repository'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function OwnerRepositoriesPage({
  ownerId,
  renderLink,
}: { ownerId: string } & {
  renderLink: import('react').ComponentProps<typeof RepositoryRows>['renderLink']
}) {
  const miniApp = useMiniAppContext()
  if (!miniApp) return null
  return (
    <div className="grid min-w-0 gap-5">
      <h1>Repositories</h1>
      <RepositoryRows subject={miniApp.account.id} ownerId={ownerId} renderLink={renderLink} />
    </div>
  )
}

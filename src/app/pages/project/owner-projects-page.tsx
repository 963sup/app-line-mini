import { OwnerProjects } from '../../features/project'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function OwnerProjectsPage({
  ownerId,
  ...links
}: Pick<
  import('react').ComponentProps<typeof OwnerProjects>,
  'ownerId' | 'renderProject' | 'renderSettings' | 'create' | 'dismissCreate'
>) {
  const miniApp = useMiniAppContext()
  return miniApp ? (
    <OwnerProjects {...links} key={ownerId} ownerId={ownerId} subject={miniApp.account.id} />
  ) : null
}

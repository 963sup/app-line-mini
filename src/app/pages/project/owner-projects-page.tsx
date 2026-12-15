import type { ComponentProps } from 'react'
import { OwnerProjects } from '../../features/project'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'

export function OwnerProjectsPage({
  ownerId,
  ...links
}: Pick<
  ComponentProps<typeof OwnerProjects>,
  'ownerId' | 'renderProject' | 'renderSettings' | 'create' | 'dismissCreate'
>) {
  const miniApp = useMiniAppContext()
  return miniApp ? (
    <OwnerProjects {...links} key={ownerId} ownerId={ownerId} subject={miniApp.account.id} />
  ) : null
}

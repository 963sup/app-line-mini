import type { ComponentProps } from 'react'
import { OwnerProjects } from '../../features/project/project-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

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

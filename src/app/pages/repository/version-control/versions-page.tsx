import { RepositoryVersions } from '../../../features/repository'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context'
import type { ComponentProps } from 'react'

/** The shared feature renders one resource section; URLs and navigation remain route-owned. */
export function VersionsPage(props: Omit<ComponentProps<typeof RepositoryVersions>, 'scope'>) {
  const { setEditing, subject, ownerId, repositoryId } = useRepositoryPageContext()
  return (
    <RepositoryVersions
      key={JSON.stringify([subject, ownerId, repositoryId, props.section])}
      onEditingChange={setEditing}
      scope={{ subject, ownerId, repositoryId }}
      {...props}
    />
  )
}

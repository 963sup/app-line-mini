import { RepositoryVersions } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'
import type { ComponentProps } from 'react'

/** Repository layout supplies the current trusted scope and route-owned link renderer. */
export function VersionsPage({
  renderRepository,
}: Pick<ComponentProps<typeof RepositoryVersions>, 'renderRepository'>) {
  const { subject, ownerId, repositoryId } = useRepositoryPageContext()
  return (
    <RepositoryVersions
      key={JSON.stringify([subject, ownerId, repositoryId])}
      scope={{ subject, ownerId, repositoryId }}
      renderRepository={renderRepository}
    />
  )
}

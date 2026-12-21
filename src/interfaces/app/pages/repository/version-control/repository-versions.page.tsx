import { renderVersionRepository } from './repository-version-navigation.view'
import { RepositoryVersions } from '../../../features/repository/repository-public.entry'
import type { VersionPresentation } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

/** The shared feature renders one resource section; URLs and navigation remain route-owned. */
export function VersionsPage(props: VersionPresentation) {
  const { setEditing, subject, ownerId, repositoryId } = useRepositoryPageContext()
  return (
    <RepositoryVersions
      key={JSON.stringify([subject, ownerId, repositoryId, props.section])}
      onEditingChange={setEditing}
      scope={{ subject, ownerId, repositoryId }}
      renderRepository={renderVersionRepository}
      {...props}
    />
  )
}

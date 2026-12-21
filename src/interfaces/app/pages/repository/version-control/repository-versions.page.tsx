import { renderVersionRepository } from './repository-version-navigation.view'
import { RepositoryVersions } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'
import type { ComponentProps } from 'react'

/** The shared feature renders one resource section; URLs and navigation remain route-owned. */
export function VersionsPage(
  props: Omit<ComponentProps<typeof RepositoryVersions>, 'scope' | 'renderRepository'>,
) {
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

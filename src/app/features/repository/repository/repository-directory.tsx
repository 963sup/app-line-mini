import { useRepository } from '../use-repository'
import { repositoryListOptions } from './repository-queries'

/** Personal and organization lists both use the named read with current authorization. */
export function useRepositoryList(
  subject: string,
  ownerId: string,
  teamId?: string,
  repositoryId?: string,
) {
  const repository = useRepository()
  return repository.useView(
    'directory',
    repositoryListOptions(subject, ownerId, teamId, repositoryId),
  )
}

import { useSourceUpdates } from '../live'
import { useObservedCollection } from '../../../../infrastructure/integrations/firebase/client/firestore/use-observed-collection.browser.ts'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser.ts'
import { firestoreCollection } from '../../../../infrastructure/integrations/firebase/client/firestore/collection.browser.ts'
import { useQuery } from '@tanstack/react-query'
import { collection, query, where } from 'firebase/firestore'
import { repositoryListOptions } from './repository-queries'
import type { RepositoryDirectoryEntry } from './repository-queries'

function personalRepositories(subject: string) {
  const source = query(
    collection(firebaseFirestore(), 'repositories'),
    where('ownerId', '==', subject),
  )
  return firestoreCollection<RepositoryDirectoryEntry>(source, (doc) => ({
    id: doc.id,
    name: doc.get('name'),
    address: doc.get('address'),
    addressCenter: doc.get('addressCenter'),
    addressRadiusMeters: doc.get('addressRadiusMeters'),
    description: doc.get('description'),
    governanceVersion: doc.get('governanceVersion'),
    ...(doc.get('archived') === true && { archived: true }),
    ...(doc.get('visibility') && { visibility: doc.get('visibility') }),
  }))
}

export function useRepositoryList(
  subject: string,
  ownerId: string,
  teamId?: string,
  repositoryId?: string,
) {
  const personal = ownerId === subject
  const directory = useObservedCollection(
    'repository.directory',
    personal ? subject : undefined,
    personalRepositories,
  )
  const options = repositoryListOptions(subject, ownerId, teamId, repositoryId)
  useSourceUpdates(
    subject,
    repositoryId
      ? [{ channel: 'metadata', id: repositoryId }]
      : [{ channel: 'repositories', id: ownerId }],
    personal ? undefined : options.queryKey,
  )
  const organization = useQuery({
    ...options,
    enabled: !personal,
  })
  if (!personal) return organization
  return {
    data:
      directory.status === 'ready'
        ? {
            repositories: [...directory.data].sort((a, b) =>
              a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
            ),
            canCreate: true as const,
          }
        : undefined,
    error: directory.error,
    isError: directory.status === 'error' || !!directory.error,
    isPending: directory.status !== 'ready' && directory.status !== 'error' && !directory.error,
    refetch: directory.refetch,
  }
}

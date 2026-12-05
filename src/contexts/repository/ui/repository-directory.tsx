import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from '@tanstack/react-db'
import { useQuery } from '@tanstack/react-query'
import { collection, query, where } from 'firebase/firestore'
import { firebaseFirestore } from '../../../integrations/firebase/client/firestore'
import { firestoreCollection } from '../../../integrations/firebase/client/firestore-collection'
import { repositoryListOptions, type RepositoryDirectoryEntry } from './repository-queries'

function personalRepositories(subject: string) {
  const source = query(
    collection(firebaseFirestore(), 'repositories'),
    where('ownerId', '==', subject),
  )
  return firestoreCollection<RepositoryDirectoryEntry>(source, (doc) => ({
    id: doc.id,
    name: doc.get('name'),
    ...(doc.get('archived') === true && { archived: true }),
    ...(doc.get('visibility') && { visibility: doc.get('visibility') }),
  }))
}

type PersonalDirectory = {
  data: { repositories: RepositoryDirectoryEntry[]; canCreate: true } | undefined
  error: unknown
  isError: boolean
  isPending: boolean
  refetch: () => void
}
const PersonalRepositoryDirectory = createContext<PersonalDirectory | null>(null)

export function RepositoryDirectory({
  subject,
  children,
}: {
  subject: string
  children: ReactNode
}) {
  const [rows, setRows] = useState(() => personalRepositories(subject))
  const { data, status } = useLiveQuery(rows)
  const value = useMemo(
    (): PersonalDirectory => ({
      data:
        status === 'ready'
          ? {
              repositories: [...data].sort((a, b) =>
                a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
              ),
              canCreate: true,
            }
          : undefined,
      error: rows.getFailure(),
      isError: status === 'error',
      isPending: status !== 'ready' && status !== 'error',
      refetch: () => setRows(personalRepositories(subject)),
    }),
    [data, rows, status, subject],
  )
  return <PersonalRepositoryDirectory value={value}>{children}</PersonalRepositoryDirectory>
}

export function useRepositoryList(subject: string, ownerId: string) {
  const personal = ownerId === subject
  const directory = useContext(PersonalRepositoryDirectory)
  const organization = useQuery({ ...repositoryListOptions(subject, ownerId), enabled: !personal })
  if (!personal) return organization
  if (!directory) throw new Error('RepositoryDirectory 必須位於工作區入口')
  return directory
}

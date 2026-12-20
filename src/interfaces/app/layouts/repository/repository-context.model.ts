import type { RepositoryDirectoryEntry } from '../../features/repository/repository-public.entry'
import { createContext, useContext } from 'react'

export type DirectoryCapabilities = NonNullable<RepositoryDirectoryEntry['capabilities']>
type RepositoryPage = DirectoryCapabilities &
  Pick<
    RepositoryDirectoryEntry,
    | 'name'
    | 'description'
    | 'address'
    | 'addressCenter'
    | 'addressRadiusMeters'
    | 'additionalSites'
    | 'visibility'
  > & {
    setEditing: (editing: boolean) => void
    subject: string
    ownerId: string
    repositoryId: string
    governanceVersion: number
    archived: boolean
    owners: ReadonlyArray<{ id: string; name: string }>
    refreshProjects: () => Promise<void>
    refreshAfterTransfer: () => Promise<void>
  }

export const RepositoryPageContext = createContext<RepositoryPage | null>(null)

export function useRepositoryPageContext() {
  const context = useContext(RepositoryPageContext)
  if (!context) throw new Error('缺少 Repository 頁面上下文')
  return context
}

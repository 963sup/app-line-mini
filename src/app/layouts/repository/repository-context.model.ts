import { createContext, useContext } from 'react'

export const RepositoryPageContext = createContext<{
  setEditing: (editing: boolean) => void
  subject: string
  ownerId: string
  repositoryId: string
  name: string
  description?: string
  governanceVersion: number
  address?: string
  additionalSites?: Array<{ address: string; addressCenter: string; addressRadiusMeters?: number }>
  addressCenter?: string
  addressRadiusMeters?: number
  visibility?: { visible: boolean; version: number }
  ownerSettings: boolean
  collaborationRole?: string
  canManage: boolean
  archived: boolean
  owners: ReadonlyArray<{ id: string; name: string }>
  refreshProjects: () => Promise<void>
  refreshAfterTransfer: () => Promise<void>
} | null>(null)

export function useRepositoryPageContext() {
  const context = useContext(RepositoryPageContext)
  if (!context) throw new Error('缺少 Repository 頁面上下文')
  return context
}

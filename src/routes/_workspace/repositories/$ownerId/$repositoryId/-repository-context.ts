import { createContext, useContext } from 'react'

export const RepositoryPageContext = createContext<{
  subject: string
  ownerId: string
  repositoryId: string
  name: string
  visibility?: { visible: boolean; version: number }
  canManage: boolean
  archived: boolean
  owners: readonly { id: string; name: string }[]
  refreshProjects: () => Promise<void>
} | null>(null)

export function useRepositoryPage() {
  const context = useContext(RepositoryPageContext)
  if (!context) throw new Error('缺少 Repository 頁面上下文')
  return context
}

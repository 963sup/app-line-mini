import { createContext } from 'react'

export type RepositoryScope = {
  subject: string
  ownerId: string
  repositoryId: string
  generation?: string
  role?: string
  canManage?: boolean
}
export const RepositoryScopeContext = createContext<RepositoryScope | null>(null)

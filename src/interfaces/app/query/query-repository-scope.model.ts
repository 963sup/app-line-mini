import { createContext, useContext } from 'react'

export type RepositoryScope = {
  subject: string
  ownerId: string
  repositoryId: string
  generation?: string
  role?: string
  canManage?: boolean
}
export const RepositoryScopeContext = createContext<RepositoryScope | null>(null)

export const attendanceKey = (subject: string, ownerId: string) =>
  ['repository.activity', subject, ownerId] as const
export function useRepositoryScope() {
  return useContext(RepositoryScopeContext)
}

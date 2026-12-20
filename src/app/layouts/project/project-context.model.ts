import { createContext, useContext } from 'react'
import type { Project } from '../../features/project/project-public.entry'

export const ProjectPageContext = createContext<{
  project: Project
  manage: boolean
  subject: string
} | null>(null)
export function useProjectPageContext() {
  const value = useContext(ProjectPageContext)
  if (!value) throw new Error('缺少 Project 容器')
  return value
}

import { createContext, useContext } from 'react'
import type { Project } from '../../../../../contexts/project/ui'
export const ProjectPage = createContext<{
  project: Project
  manage: boolean
  subject: string
} | null>(null)
export function useProjectPage() {
  const value = useContext(ProjectPage)
  if (!value) throw new Error('缺少 Project 容器')
  return value
}

import type { ProjectItem } from '../../../../domain/project-item/project-item.ts'
import type { ProjectViewSummary } from '../../../../domain/project-view/project-view.ts'
export interface ProjectListEntry {
  updatedAt?: number
  visibility?: { visible: boolean; version: number }
  lifecycle?: { closed: boolean; version: number }
  views?: ProjectViewSummary[]
  id: string
  number: number
  title: string
  repositories: { id: string; name: string }[]
  archivedItems?: ProjectItem[]
  items: ProjectItem[]
}

export type ListOwnedProjects = (ownerId: string) => Promise<ProjectListEntry[]>

export interface DraftProjectItem {
  id: string
  kind: 'draft'
  title: string
}

export type ProjectItem =
  | DraftProjectItem
  | {
      id: string
      kind: 'issue'
      issueId: string
      repositoryId: string
      repositoryOwnerId: string
      repositoryName: string
      number: number
      title: string
      closeReason: string | null
    }

export interface ProjectViewSummary {
  id: string
  name: string
  layout: 'table' | 'board' | 'roadmap'
  filter: string
  sort: 'source' | 'asc' | 'desc'
  version: number
}

export interface Project {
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

export function projectTitle(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 512) return undefined
  return value.trim() || undefined
}

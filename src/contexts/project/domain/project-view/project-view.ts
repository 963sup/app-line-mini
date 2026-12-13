export interface ProjectViewSummary {
  id: string
  name: string
  layout: 'table' | 'board' | 'roadmap'
  groupFieldId?: string | null
  filter: string
  sort: 'source' | 'asc' | 'desc'
  version: number
}

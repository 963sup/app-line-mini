export interface ProjectViewSummary {
  id: string
  name: string
  layout: 'table' | 'board' | 'roadmap'
  filter: string
  sort: 'source' | 'asc' | 'desc'
  version: number
}

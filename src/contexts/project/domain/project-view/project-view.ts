export interface ProjectViewSummary {
  id: string
  name: string
  layout: 'table' | 'board' | 'roadmap'
  groupFieldId?: string | null
  roadmap?: {
    startFieldId: string | null
    endFieldId: string | null
    iterationFieldId: string | null
  } | null
  filter: string
  sort: 'source' | 'asc' | 'desc'
  version: number
}

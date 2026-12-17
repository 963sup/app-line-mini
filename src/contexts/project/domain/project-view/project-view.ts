export const projectLayouts = ['table', 'board', 'roadmap', 'matrix'] as const
export interface ProjectViewSummary {
  id: string
  name: string
  layout: (typeof projectLayouts)[number]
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

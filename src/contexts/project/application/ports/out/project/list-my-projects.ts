import type { ProjectViewSummary } from '../../../../domain/project-view/project-view.ts'
import type {
  ProjectField,
  ProjectFieldValue,
} from '../../../../domain/project-field/project-field.ts'

/** Viewer-specific projection. Issue fields are resolved from the readable source at query time. */
interface DraftProjectItem {
  id: string
  kind: 'draft'
  title: string
  body?: string
  contentVersion?: number
  fieldValues?: ProjectFieldValue[]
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
      milestone?: {
        id: string
        number: number
        title: string
        dueOn: string | null
        state: 'open' | 'closed'
      }
      fieldValues?: ProjectFieldValue[]
    }

export interface ProjectListEntry {
  updatedAt?: number
  visibility?: { visible: boolean; version: number }
  lifecycle?: { closed: boolean; version: number }
  views?: ProjectViewSummary[]
  fields?: ProjectField[]
  id: string
  number: number
  title: string
  repositories: { id: string; name: string }[]
  archivedItems?: ProjectItem[]
  items: ProjectItem[]
}

export type ListOwnedProjects = (ownerId: string) => Promise<ProjectListEntry[]>

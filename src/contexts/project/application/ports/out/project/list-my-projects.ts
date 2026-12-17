import type { ReadableIssueSource } from '../../../../../repository/contracts/index.ts'
import type { ProjectViewSummary } from '../../../../domain/project-view/project-view.ts'
import type {
  ProjectField,
  ProjectFieldValue,
} from '../../../../domain/project-field/project-field.ts'

// A graph belongs to a single project. A directory can request summaries or full entries.
export type ProjectListSelection =
  | { projectNumber: number; graph?: true; summaryOnly?: never }
  | { projectNumber?: never; graph?: never; summaryOnly?: true }

export interface DraftProjectItem {
  id: string
  kind: 'draft'
  title: string
  body?: string
  contentVersion?: number
  fieldValues?: Array<ProjectFieldValue>
}

/** Viewer-specific projection. Issue fields are resolved from the readable source at query time. */
export type IssueProjectItem = Pick<
  ReadableIssueSource,
  | 'repositoryId'
  | 'repositoryName'
  | 'number'
  | 'title'
  | 'closeReason'
  | 'graph'
  | 'workPosition'
  | 'milestone'
> & {
  id: string
  kind: 'issue'
  issueId: string
  repositoryOwnerId: ReadableIssueSource['ownerId']
  fieldValues?: Array<ProjectFieldValue>
}

export type ProjectItem = DraftProjectItem | IssueProjectItem

export interface ProjectListEntry {
  updatedAt?: number
  visibility?: { visible: boolean; version: number }
  lifecycle?: { closed: boolean; version: number }
  views?: Array<ProjectViewSummary>
  fields?: Array<ProjectField>
  id: string
  number: number
  title: string
  repositories: Array<{ id: string; name: string }>
  archivedItems?: Array<ProjectItem>
  items: Array<ProjectItem>
}

export type ListOwnedProjects = (ownerId: string) => Promise<Array<ProjectListEntry>>

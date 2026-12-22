import type { StoredProjectItem } from '../../domain/project-planning-project-item.entity.ts'
import type { ReadableIssueSource } from '../../contracts/repository-public.api.ts'
import type { ProjectViewSummary } from '../../domain/project-tracking-project-view.entity.ts'
import type {
  ProjectField,
  ProjectFieldValue,
} from '../../domain/project-tracking-project-field.entity.ts'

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

type ItemTimes = { createdAt?: number; updatedAt?: number; archivedAt?: number }
export type ProjectItem = (DraftProjectItem | IssueProjectItem) & ItemTimes

export interface ProjectListEntry {
  createdAt?: number
  createdBy?: string
  updatedAt?: number
  visibility?: { visible: boolean; version: number }
  lifecycle?: { closed: boolean; version: number; closedAt?: number }
  views?: Array<ProjectViewSummary>
  fields?: Array<ProjectField>
  id: string
  number: number
  title: string
  repositories: Array<{ id: string; name: string }>
  archivedItems?: Array<ProjectItem>
  items: Array<ProjectItem>
}

export type ListOwnedProjects = (
  ownerId: string,
  subject: string,
  version: number | undefined,
  selection: ProjectListSelection,
) => Promise<Array<ProjectListEntry>>

/** Resolve one page of the viewer's readable Issues or one bounded, induced graph. */
type ProjectIssueProjection = {
  graphLimit: number
  visible: (
    ids: ReadonlyArray<string>,
    projection: 'project' | 'graph',
  ) => Promise<ReadonlyMap<string, ReadableIssueSource>>
}

/** Assemble planning items from the viewer's current read snapshot. */
export type ResolveProjectItems = (
  pages: AsyncIterable<ReadonlyArray<{ id: string; item: StoredProjectItem } & ItemTimes>>,
  fields: ReadonlyArray<ProjectField>,
  graph: boolean | undefined,
  ports: ProjectIssueProjection,
) => Promise<{ items: Array<ProjectItem>; archivedItems: Array<ProjectItem> }>

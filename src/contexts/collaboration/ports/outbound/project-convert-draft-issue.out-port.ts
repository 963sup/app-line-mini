import type { StoredProjectItem } from '../../domain/project-planning-project-item.entity.ts'

export type ConversionIntent = { projectId: string; itemId: string; repositoryId: string }
export type Conversion = (intent: ConversionIntent) => Promise<boolean>

/** All capabilities bind to the same attempt, deterministic Issue and requested destination. */
type DraftConversionAttempt = {
  repository: () => Promise<{ ownerId: string } | undefined>
  issue: () => Promise<{ repositoryId: string } | undefined>
  linked: () => Promise<boolean>
  create: (title: string, body?: string) => Promise<boolean>
  attach: (item: Extract<StoredProjectItem, { kind: 'issue' }>) => void
}

/** Run the Project decision against facts and capabilities from the current attempt. */
export type ApplyDraftConversion = (
  item: StoredProjectItem | undefined,
  issueId: string,
  destination: { ownerId: string; repositoryId: string },
  ports: DraftConversionAttempt,
) => Promise<boolean>

import type { DraftRevision } from '../../domain/project-planning-project-item.entity.ts'

export type DraftChange = { projectId: string; itemId: string } & DraftRevision
export type DraftWriter = (command: DraftChange) => Promise<boolean>

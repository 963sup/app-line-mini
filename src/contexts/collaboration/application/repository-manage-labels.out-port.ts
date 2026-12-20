import type { LabelTarget } from '../domain/repository-label.model.ts'

export type LabelWrite = { id: string } & (
  | { action: 'create' | 'edit'; name: string; description: string; color: string; version: number }
  | { action: 'delete'; version: number }
  | { action: 'assign' | 'unassign'; target: LabelTarget }
)
export type SaveLabel = (command: LabelWrite) => Promise<boolean>

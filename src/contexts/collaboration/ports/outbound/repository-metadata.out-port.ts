import type { LabelTarget } from '../../domain/repository-label.entity.ts'

export type LabelWrite = { id: string } & (
  | { action: 'create' | 'edit'; name: string; description: string; color: string; version: number }
  | { action: 'delete'; version: number }
  | { action: 'assign' | 'unassign'; target: LabelTarget }
)
export type SaveLabel = (command: LabelWrite) => Promise<boolean>

export type MilestoneWrite = { id: string } & (
  | {
      action: 'create' | 'edit'
      title: string
      description: string
      dueOn: string | null
      version: number
    }
  | { action: 'close' | 'reopen' | 'delete'; version: number }
  | { action: 'assign'; issueId: string; previousId: string | null }
  | { action: 'unassign'; issueId: string }
)
export type SaveMilestone = (command: MilestoneWrite) => Promise<boolean>

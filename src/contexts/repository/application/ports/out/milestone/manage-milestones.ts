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

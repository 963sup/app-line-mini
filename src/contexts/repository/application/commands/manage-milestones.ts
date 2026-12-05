import type { SaveMilestone, MilestoneWrite } from '../ports/out/manage-milestones.ts'
export async function execute(canManage: boolean, command: MilestoneWrite, save: SaveMilestone) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}

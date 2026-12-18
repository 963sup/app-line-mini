import type { MilestoneWrite, SaveMilestone } from '../../ports/out/milestone/manage-milestones.ts'

export async function manageMilestones(
  canManage: boolean,
  command: MilestoneWrite,
  save: SaveMilestone,
) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}

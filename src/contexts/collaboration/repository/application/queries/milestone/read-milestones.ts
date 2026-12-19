import type { ReadMilestones } from '../../ports/out/milestone/read-milestones.ts'

export async function readMilestones(read: ReadMilestones, issueId?: string) {
  return { status: 'ok', milestones: await read(issueId) } as const
}

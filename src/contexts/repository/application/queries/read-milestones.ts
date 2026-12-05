import type { ReadMilestones } from '../ports/out/read-milestones.ts'
export async function execute(read: ReadMilestones, issueId?: string) {
  return { status: 'ok', milestones: await read(issueId) } as const
}

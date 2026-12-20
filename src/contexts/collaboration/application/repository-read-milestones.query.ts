import type { ReadMilestones } from '../ports/outbound/repository-read-milestones.out-port.ts'

export async function readMilestones(read: ReadMilestones, issueId?: string) {
  return { status: 'ok', milestones: await read(issueId) } as const
}

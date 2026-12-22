export type Milestone = {
  id: string
  number: number
  title: string
  description: string
  dueOn: string | null
  state: 'open' | 'closed'
  version: number
  assigned: boolean
}
type MilestoneSnapshot = Milestone & {
  openIssues: number
  closedIssues: number
  createdAt: number
  updatedAt: number
  closedAt: number | null
  createdBy: string
}
export type ReadMilestones = (issueId?: string) => Promise<Array<MilestoneSnapshot>>

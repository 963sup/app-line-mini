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
export type ReadMilestones = (issueId?: string) => Promise<Array<Milestone>>

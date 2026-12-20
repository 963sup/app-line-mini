/** Fields shared by a proposed item and the revision a reviewer confirms. */
export type CandidateFields = Readonly<{
  kind: 'task' | 'event' | 'announcement'
  title: string
  date: string | null
  assignee: string | null
}>

export type Candidate = CandidateFields &
  Readonly<{
    id: string
    revision: number
    completedAt?: number
    status: 'pending' | 'confirmed' | 'rejected'
    sources: Array<string>
  }>

/** Proposed change whose source IDs must be resolved against the current conversation. */
export type CandidateChange = CandidateFields & {
  target: string | null
  cancel: boolean
  sources: Array<string>
}

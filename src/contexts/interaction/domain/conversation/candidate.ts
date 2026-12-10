import * as v from 'valibot'

const date = v.pipe(
  v.string(),
  v.regex(/^\d{4}-\d{2}-\d{2}$/),
  v.check((s) => {
    const parsed = new Date(s + 'T00:00:00Z')
    return Number.isFinite(+parsed) && parsed.toISOString().startsWith(s)
  }),
)
export const candidateFields = v.object({
  kind: v.picklist(['task', 'event', 'announcement']),
  title: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200)),
  date: v.nullable(date),
  assignee: v.nullable(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100))),
})
export type CandidateFields = v.InferOutput<typeof candidateFields>
export type Candidate = CandidateFields & {
  id: string
  revision: number
  completedAt?: number
  status: 'pending' | 'confirmed' | 'rejected'
  sources: string[]
}
export const candidateChangeSchema = v.object({
  ...candidateFields.entries,
  target: v.nullable(v.string()),
  cancel: v.boolean(),
  sources: v.pipe(v.array(v.string()), v.minLength(1), v.maxLength(100)),
})
export type CandidateChange = v.InferOutput<typeof candidateChangeSchema>

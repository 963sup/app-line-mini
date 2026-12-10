export type DiscussionCategory = { id: string; name: string; format: 'open' | 'question' }
export type DiscussionSummary = {
  id: string
  number: number
  title: string
  categoryId: string
  closed: boolean
  version: number
  lastActivityAt?: number
}
export type DiscussionDetail = DiscussionSummary & {
  body: string
  question: boolean
  answerId: string | null
  issueNumbers: number[]
  comments: { id: string; body: string; parentId?: string }[]
}
export type DiscussionReader = {
  categories: () => Promise<DiscussionCategory[]>
  list: () => Promise<DiscussionSummary[]>
  detail: (number: number) => Promise<DiscussionDetail | undefined>
}

export type NoticeState = {
  issueId: string
  version: number
  field: 'read' | 'saved' | 'done'
  value: boolean
}
export type SetNoticeState = (intent: NoticeState) => Promise<boolean>

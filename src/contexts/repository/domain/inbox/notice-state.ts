export type NoticeState = {
  threadIds: string[]
  field: 'read' | 'saved' | 'done' | 'subscribed'
  value: boolean
}

export function isNoticeField(field: string): field is NoticeState['field'] {
  return field === 'read' || field === 'done' || field === 'saved' || field === 'subscribed'
}

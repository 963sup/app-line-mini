import { freshPrivateEvent } from './channel-conversation-note-state.vo.ts'
import type { Conversation } from './channel-conversation.aggregate.ts'

export type Choice = { groupId: string; policyId: string; name: string; resourceId: string }
export type Session = {
  owner: string
  choices: Array<Choice>
  until: number
  selected: number
  deleting: number | null
  last: number
  ids: Array<string>
}
export type PersonalCommand = {
  action:
    | 'group-id'
    | 'list'
    | 'select'
    | 'add'
    | 'update'
    | 'read'
    | 'delete'
    | 'confirm'
    | 'search'
  text: string
  indices: Array<number>
}

export function noteChange(record: Conversation, text: string) {
  return { ...record, privateNote: text, noteRevision: (record.noteRevision ?? 0) + 1 }
}

export function advanceSession(
  old: Session | undefined,
  subject: string,
  at: number,
  id: string,
  now: number,
) {
  const session: Session = {
    owner: subject,
    choices: [],
    until: 0,
    selected: -1,
    deleting: null,
    last: 0,
    ids: [],
    ...old,
  }
  if (
    !freshPrivateEvent(
      old?.owner ?? subject,
      subject,
      at,
      session.last,
      session.ids.includes(id),
      now,
    )
  )
    return
  session.ids = at === session.last ? [...session.ids, id] : [id]
  if (session.ids.length > 50) return
  session.last = at
  return session
}

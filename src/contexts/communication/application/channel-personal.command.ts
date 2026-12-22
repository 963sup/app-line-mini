import { authorizedConversation } from './channel-permits-conversation-policy.query.ts'
import type {
  Choice,
  PersonalCommand,
  Session,
} from '../domain/channel-conversation-personal.service.ts'
import { advanceSession, noteChange } from '../domain/channel-conversation-personal.service.ts'
import { privateAccess } from '../domain/channel-conversation-private-access.policy.ts'
import type { Conversation } from '../domain/channel-conversation.aggregate.ts'
import { privateSearch } from './channel-private-search.query.ts'
import type { ConversationEvidenceStore } from '../ports/outbound/channel-evidence-store.out-port.ts'

type UsedChoice = Choice & { revision?: number; noteRevision?: number }

/** Recheck all sources in one snapshot before returning a private reply. */
export async function canReplyPrivately(
  subject: string,
  used: ReadonlyArray<UsedChoice>,
  read: (groupId: string) => Promise<Conversation | undefined>,
  permitted: (groupId: string, record: Conversation) => Promise<boolean>,
) {
  for (const item of used) {
    const { groupId, policyId, revision, noteRevision } = item
    const current = await authorizedConversation(
      await read(groupId),
      { subject, policyId, ...(revision !== undefined && { revision }) },
      (record) =>
        revision !== undefined && (record.noteRevision ?? 0) !== noteRevision
          ? Promise.resolve(false)
          : permitted(groupId, record),
    )
    if (!current) return false
  }
  return true
}

type Opened = {
  record: Conversation
  permitted: boolean
  evidence: ConversationEvidenceStore
  save: (record: Conversation) => void
}
export async function personal(
  input: PersonalCommand,
  event: { id: string; at: number; subject: string; destination: string },
  ports: {
    now: number
    session?: Session
    locations: Array<string>
    open: (group: string) => Promise<Opened | undefined>
    save: (session: Session) => void
  },
) {
  const { subject, at, id, destination } = event
  const session = advanceSession(ports.session, subject, at, id, ports.now)
  if (!session) return
  const used: Array<UsedChoice> = []
  const finish = (text: string) => {
    ports.save(session)
    return { text, used }
  }
  if (input.action === 'list') {
    session.choices = []
    session.selected = -1
    session.deleting = null
    session.until = ports.now + 600000
    for (const groupId of ports.locations) {
      const group = await ports.open(groupId)
      if (!group?.permitted || group.record.policy.subject !== subject) continue
      const p = group.record.policy
      session.choices.push({
        groupId,
        policyId: p.id,
        name: p.resource.id + ' · ' + groupId.slice(-6),
        resourceId: p.resource.id,
      })
    }
    used.push(...session.choices)
    return finish(session.choices.map((g, i) => i + 1 + ' ' + g.name).join('\n') || '沒有可用群組')
  }
  if (input.action === 'group-id' && (session.until <= ports.now || session.selected < 0))
    return finish('請先輸入「我的群組」，再依清單輸入「選擇群組 1」。')
  if (session.until <= ports.now) return finish('請先輸入「我的群組」')
  const indices =
    input.action !== 'group-id' && input.indices.length ? input.indices : [session.selected]
  const opened = new Map<string, Opened>()
  for (const index of indices) {
    const choice = session.choices.at(index)
    if (index < 0 || !choice) return finish('請先選擇群組')
    const group = await ports.open(choice.groupId)
    if (
      !group ||
      !privateAccess(
        subject,
        group.record.policy.subject,
        group.record.policy.id,
        choice.policyId,
        group.permitted,
      )
    )
      return finish('權限已變更，請重新選擇')
    used.push({
      ...choice,
      ...((input.action === 'search' || input.action === 'read') && {
        revision: group.record.revision,
        noteRevision: group.record.noteRevision ?? 0,
      }),
    })
    opened.set(choice.groupId, group)
  }
  const first = used[0]
  const group = opened.get(first.groupId)!
  const record = group.record
  const prior = session.deleting
  session.deleting = null
  switch (input.action) {
    case 'group-id':
      return finish('群組 ID：' + first.groupId)
    case 'select':
      session.selected = indices[0]
      return finish('已選擇 ' + first.name)
    case 'read':
      return finish(record.privateNote || '尚無筆記')
    case 'add':
    case 'update': {
      if (input.action === 'add' && record.privateNote)
        return finish('已有筆記，請明確輸入「更新筆記 內容」')
      if (input.action === 'update' && !record.privateNote) return finish('請先輸入「記一下 內容」')
      group.save(noteChange(record, input.text))
      return finish('筆記已儲存')
    }
    case 'delete':
      session.deleting = record.noteRevision ?? 0
      return finish('請輸入「確認刪除筆記」')
    case 'confirm':
      if (prior === null || prior !== (record.noteRevision ?? 0)) return finish('請重新確認刪除')
      group.save(noteChange(record, ''))
      return finish('筆記已刪除')
    case 'search': {
      const result = await privateSearch(
        subject,
        {
          action: 'conversation-private-search',
          destination,
          groupId: first.groupId,
          policyId: first.policyId,
          resource: { kind: 'Repository', id: first.resourceId },
          query: input.text,
          groups: used.slice(1),
        },
        (key) => Promise.resolve(opened.get(key)),
      )
      if (result.status !== 'ok') return finish('搜尋已失效')
      return finish(
        result.results
          .map((g, i) =>
            [
              used[i].name,
              g.privateNote,
              ...g.matches.map((m) => m.text.slice(0, 120)),
              g.truncated ? '搜尋範圍有限' : '',
            ]
              .filter(Boolean)
              .join('\n'),
          )
          .join('\n')
          .slice(0, 4000),
      )
    }
  }
}

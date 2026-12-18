import {
  confirmedAnswer,
  expandQuestion,
} from '../../../../domain/intangible/conversation/confirmed-answer.ts'
import type { Conversation } from '../../../../domain/intangible/conversation/conversation.ts'

export function memberAnswer(
  record: Conversation,
  subject: string,
  userId: string,
  question: string,
) {
  const member = record.policy.memberAnswers?.find((m) => m.userId === userId)
  if (!member || subject === record.policy.subject) return
  const mine = question.includes('我的待辦')
  const candidates = record.candidates?.filter(
    (c) =>
      c.title.startsWith('公開：') &&
      (!mine || (c.kind === 'task' && c.assignee === member.name && c.completedAt === undefined)),
  )
  if (!candidates?.length) return
  const visible = {
    ...record,
    candidates: candidates.map((c) => ({ ...c, title: c.title.slice(3) })),
    messages: record.messages.filter((m) => candidates.some((c) => c.sources.includes(m.id))),
  }
  const answer = confirmedAnswer(
    visible,
    expandQuestion(visible, mine ? visible.candidates.map((c) => c.title).join(' ') : question),
  )
  if (answer) return { ...answer, memberSubject: subject }
}

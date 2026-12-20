import {
  answerEvidence,
  groupKnowledge,
  learnedAlias,
  proposal,
} from './channel-conversation-group-knowledge.service.ts'
import type { Conversation, ConversationSummary } from './channel-conversation.aggregate.ts'

/** Quote the reviewed record, never attribute corrected text to the original author. */
export function confirmedAnswer(
  record: Conversation,
  expanded: string,
): ConversationSummary | undefined {
  const knowledge = groupKnowledge(record)
  const normalized = expanded.normalize('NFKC').toLowerCase()
  const topics = (record.candidates ?? [])
    .flatMap((c) => {
      const item = proposal(c)
      if (item && !knowledge.some((k) => k.c.id === c.id)) return []
      if (
        c.status !== 'confirmed' ||
        !c.title.trim() ||
        (!(item?.kind === 'rule' && expanded.includes(item.key)) &&
          !normalized.includes(c.title.normalize('NFKC').toLowerCase()))
      )
        return []
      const evidence = answerEvidence(record, c)
      if (!evidence) return []
      const detail = [
        c.title,
        c.date,
        c.assignee,
        c.kind === 'task' ? (c.completedAt === undefined ? '未完成' : '已完成') : null,
      ]
        .filter(Boolean)
        .join(' · ')
      return [
        {
          title: '已確認事項',
          detail,
          sources: c.sources,
          citations: [
            {
              kind: 'confirmed' as const,
              policyId: record.policy.id,
              id: c.id,
              version: c.revision,
              at: Math.max(...evidence.map((e) => e.message.at)),
              quote: detail,
            },
          ],
        },
      ]
    })
    .sort((a, b) => b.citations[0].at - a.citations[0].at)
    .slice(0, 5)
  if (topics.length > 1) for (const topic of topics) topic.title = '多筆確認紀錄，請核對'
  for (const topic of topics) {
    if (
      record.messages.some(
        (m) =>
          !m.attachment &&
          m.at > topic.citations[0].at &&
          m.text.includes(topic.detail.split(' · ')[0]) &&
          /改期|取消|更正|延期/u.test(m.text),
      )
    )
      topic.title = '已有更新訊息，請重新確認'
  }
  if (topics.length)
    return {
      topics,
      answerRevision: record.revision,
      covered: [...new Set(topics.flatMap((t) => t.sources))],
    }
}

export function expandQuestion(record: Conversation, question: string) {
  const learned = learnedAlias(groupKnowledge(record), question)
  if (learned) return question.replaceAll(learned.key, () => learned.value).slice(0, 300)
  const entry = record.policy.aliases?.find((e) => question.includes(e.alias))
  return entry ? question.replaceAll(entry.alias, () => entry.term).slice(0, 300) : question
}

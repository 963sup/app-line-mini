import type { Conversation, ConversationSummary } from './channel-conversation.aggregate.ts'
import { resolveReviewEvidence } from './channel-conversation.aggregate.ts'
import type { Candidate } from './channel-conversation-candidate.entity.ts'
import { usableKnowledge } from './channel-conversation-knowledge-state.service.ts'

/** Keep the existing editable review envelope. Reserved titles never publish as notices. */
export function proposal(c: Candidate) {
  if (c.kind !== 'announcement') return
  const match = /^(別名|規則)[:：]([^=＝]{1,60})[=＝](.{1,130})$/u.exec(c.title)
  if (!match) return
  const key = match[2].trim(),
    value = match[3].trim()
  if (key && value) return { kind: match[1] === '別名' ? 'alias' : 'rule', key, value }
}
export function answerEvidence(record: Conversation, c: Candidate) {
  const evidence = resolveReviewEvidence(record, c)
  if (
    evidence?.some(({ message }) => message.attachment) &&
    !(record.policy.processAttachmentContent && record.policy.includeMediaInAnswers)
  )
    return
  return evidence
}

export function groupKnowledge(record: Conversation) {
  const entries = (record.candidates ?? []).flatMap((c) => {
    const item = proposal(c)
    if (!item || c.status !== 'confirmed') return []
    const evidence = answerEvidence(record, c)
    return evidence ? [{ ...item, c, at: Math.max(...evidence.map((e) => e.message.at)) }] : []
  })
  return entries.filter((e) => {
    const values = new Set(
      entries.filter((o) => o.kind === e.kind && o.key === e.key).map((o) => o.value),
    )
    if (e.kind === 'alias')
      for (const alias of record.policy.aliases ?? [])
        if (alias.alias === e.key) values.add(alias.term)
    return usableKnowledge(e.c.status === 'confirmed', true, values.size)
  })
}

export function learnedAlias(knowledge: ReturnType<typeof groupKnowledge>, question: string) {
  return knowledge
    .filter((e) => e.kind === 'alias' && question.includes(e.key))
    .sort((a, b) => b.key.length - a.key.length)
    .at(0)
}

export function citeAlias(
  record: Conversation,
  question: string,
  summary: ConversationSummary | null,
) {
  if (!summary) return null
  const alias = learnedAlias(groupKnowledge(record), question)
  if (!alias) return summary
  const c = alias.c
  const citation = {
    kind: 'confirmed' as const,
    policyId: record.policy.id,
    id: c.id,
    version: c.revision,
    at: alias.at,
    quote: c.title,
  }
  return {
    ...summary,
    topics: summary.topics.map((t) => ({
      ...t,
      citations: [...(t.citations ?? []), citation],
      sources: [...new Set([...t.sources, ...c.sources])],
    })),
  }
}

import { principalForLineAccount } from '../account/principal.server.ts'
import { randomUUID } from 'node:crypto'
import {
  confirmedTools,
  prepareConversationOperation,
  commitConversationSummary,
  permitsConversationPolicy,
  findActiveConversationBinding,
  applyCandidateChanges,
  collectConversationEvent,
  candidateSourceText,
  awaitingEvidence,
  resolveConversationMedia,
  summarizeConversation,
  type Conversation,
  type ConversationEvent,
  type ConversationInput,
} from '../../../contexts/interaction/contracts/application.ts'
import { downloadConversationContent } from '../../../infrastructure/integrations/line/messaging/group/conversation-content.server.ts'
import { parseConversationMedia } from '../../../infrastructure/integrations/openai/conversation-media.server.ts'
import { extractConversationCandidates } from '../../../infrastructure/integrations/openai/conversation-candidates.server.ts'
import type {
  CandidateProvider,
  SummaryProvider,
} from '../../../contexts/interaction/contracts/index.ts'
import type { ResourceScope } from '../../../core/resource/scope.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  conversations,
  conversationLocations,
} from '../../../infrastructure/persistence/interaction/firestore/conversation.server.ts'
import { summarizeWithOpenAI } from '../../../infrastructure/integrations/openai/conversation-summary.server.ts'
import { lineGroupBindingAccess } from '../interaction/line-group-bindings.server.ts'
import { resolveLineResource } from './line-resource-scope.server.ts'

async function activeBinding(
  scope: TransactionScope,
  resource: ResourceScope,
  groupId: string,
  subject: string,
) {
  const resolved = await resolveLineResource(scope, resource, subject)
  return findActiveConversationBinding(resolved, resource, groupId, lineGroupBindingAccess(scope))
}

/** 排程與互動操作皆須重讀來源資源、綁定世代與期限。 */
export async function conversationPermitted(
  scope: TransactionScope,
  groupId: string,
  record: Conversation,
  now = Date.now(),
) {
  return permitsConversationPolicy(record.policy, now, () =>
    activeBinding(scope, record.policy.resource, groupId, record.policy.subject),
  )
}

/** 同批同群組共用一次快照讀寫；依平台順序套用收回與新訊息。 */
async function collectBatch(
  destination: string,
  groupId: string,
  events: ConversationEvent[],
  db: ReturnType<typeof adminFirestore>,
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const store = conversations(db, destination, groupId)
      const record = await store.read(tx)
      if (!record) return
      if (!(await conversationPermitted(scope, groupId, record))) {
        store.remove(tx)
        return
      }
      const now = Date.now()
      const next = events.reduce(
        (state, event) => collectConversationEvent(state, event, now),
        record,
      )
      if (next !== record) store.save(tx, next)
      return awaitingEvidence(next) ? next.policy.id : undefined
    }),
  )
}

/** 同批的收回與收集先提交，供應商故障也不能阻止同批後續來源的失效。 */
export async function collectConversationEvents(
  destination: string,
  events: { groupId: string; event: ConversationEvent }[],
  db = adminFirestore(),
) {
  const groups = new Map<string, ConversationEvent[]>()
  for (const { groupId, event } of events) {
    const batch = groups.get(groupId) ?? []
    batch.push(event)
    groups.set(groupId, batch)
  }
  const pending: [string, string][] = []
  for (const [groupId, batch] of groups) {
    const policyId = await collectBatch(destination, groupId, batch, db)
    if (policyId) pending.push([groupId, policyId])
  }
  return async () => {
    const errors: unknown[] = []
    for (const [groupId, policyId] of pending) {
      try {
        await processConversationSources(destination, groupId, policyId, db)
      } catch (error) {
        errors.push(error)
      }
    }
    if (errors.length) throw new AggregateError(errors, '群組待處理來源需要重送')
  }
}

async function processConversationSources(
  destination: string,
  groupId: string,
  policyId: string,
  db: ReturnType<typeof adminFirestore>,
) {
  const store = conversations(db, destination, groupId)
  async function check(result?: {
    sourceId: string
    text: Awaited<ReturnType<typeof parseConversationMedia>>
  }) {
    return db.runTransaction(
      (tx) =>
        withFirestoreTransactionScope(db, tx, async (scope) => {
          const current = await store.read(tx)
          if (
            !current ||
            current.policy.id !== policyId ||
            !(await conversationPermitted(scope, groupId, current))
          )
            return
          if (!result) return current
          const next = resolveConversationMedia(current, policyId, result.sourceId, result.text)
          if (next !== current) store.save(tx, next)
          return next
        }),
      result ? { readOnly: false } : { readOnly: true },
    )
  }
  let snapshot = await check()
  if (!snapshot) return
  // 一次只處理開始時的附件。後到訊息由自己的事件接手，舊工作不得追逐新來源或跨政策世代。
  const pending = snapshot.messages.filter((message) => message.parsed?.state === 'pending')
  const failures: unknown[] = []
  for (const source of pending) {
    if (!source.attachment) continue
    snapshot = await check()
    if (!snapshot?.messages.some((m) => m.id === source.id && m.parsed?.state === 'pending'))
      continue
    let text: Awaited<ReturnType<typeof parseConversationMedia>>
    try {
      const bytes = await downloadConversationContent(source.id)
      snapshot = await check()
      if (!snapshot?.messages.some((m) => m.id === source.id && m.parsed?.state === 'pending'))
        continue
      text =
        bytes && Buffer.isBuffer(bytes)
          ? await parseConversationMedia(source.attachment, source.text, bytes)
          : bytes
    } catch (error) {
      failures.push(error)
      continue
    }
    snapshot = await check({ sourceId: source.id, text })
    if (text && typeof text === 'object') console.error('LINE 附件處理需修正服務配置', text.blocked)
  }
  if (snapshot?.extractionPending?.length)
    await finishExtraction(destination, groupId, policyId, db, extractConversationCandidates)
  if (failures.length) throw new AggregateError(failures, '附件暫時無法處理')
}

/** 模型在交易外執行。並發快照失效時重讀未完成工作；Webhook 重送沿用相同的待處理集合。 */
async function finishExtraction(
  destination: string,
  groupId: string,
  policyId: string,
  db: ReturnType<typeof adminFirestore>,
  provider: CandidateProvider,
) {
  const store = conversations(db, destination, groupId)
  let record = await db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const current = await store.read(tx)
        return current?.policy.id === policyId &&
          (await conversationPermitted(scope, groupId, current))
          ? current
          : undefined
      }),
    { readOnly: true },
  )
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!record?.policy.candidateTimeZone || !record.extractionPending?.length) return
    const snapshot: Conversation = record
    const messages = record.messages
      .flatMap((m) => {
        const text = candidateSourceText(m)
        return m.author && text
          ? [
              {
                id: m.id,
                at: m.at,
                text,
                author: 'member-' + snapshot.policy.authors.indexOf(m.author),
              },
            ]
          : []
      })
      .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
    const changes = await provider({
      timeZone: record.policy.candidateTimeZone,
      pending: record.extractionPending,
      candidates: record.candidates ?? [],
      messages,
    })
    record = await db.runTransaction((tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const current = await store.read(tx)
        if (
          !current ||
          current.policy.id !== snapshot.policy.id ||
          !(await conversationPermitted(scope, groupId, current))
        )
          return
        if (current.revision !== snapshot.revision) return current
        store.save(tx, applyCandidateChanges(current, changes, randomUUID))
      }),
    )
  }
  if (record?.extractionPending?.length) throw Error('群組來源持續變更，請重送待抽取工作')
}

/** 管理者操作只針對已核准的資源；摘要在外部呼叫前後各核對政策與版本。 */
export async function operateConversation(
  subject: string,
  input: ConversationInput,
  db = adminFirestore(),
  provider: SummaryProvider = summarizeWithOpenAI,
) {
  const { resource, groupId, destination, action } = input
  const store = conversations(db, destination, groupId)
  // LINE 身分查核在可重試的 Firestore 交易外執行。
  const recipientSubject =
    action === 'conversation-set-digest' && input.recipient
      ? (await principalForLineAccount(input.recipient))?.subject
      : undefined
  const prepare = await db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const record = await store.read(tx)
        return prepareConversationOperation(subject, input, record, {
          recipientSubject,
          mayManage: async () =>
            (await resolveLineResource(scope, resource, subject)).status === 'ok',
          activeBinding: () => activeBinding(scope, resource, groupId, subject),
          permitted: (current) => conversationPermitted(scope, groupId, current),
          save: (next) => store.save(tx, next),
          revoke: (policyId, actor) => store.revoke(tx, policyId, actor),
          now: Date.now,
          newId: randomUUID,
        })
      }),
    action === 'conversation-query' ||
      action === 'conversation-digest-settings' ||
      action === 'conversation-ask' ||
      action === 'conversation-summary'
      ? { readOnly: true }
      : { readOnly: false },
  )
  if (prepare.status === 'retry') {
    // 重送與人工恢復共用同一工作集合；政策失效時不得藉重試延長期限或復原舊來源。
    await processConversationSources(destination, groupId, prepare.record.policy.id, db)
    return { status: 'ok' } as const
  }
  if (prepare.status === 'recompute') {
    await finishExtraction(
      destination,
      groupId,
      prepare.record.policy.id,
      db,
      extractConversationCandidates,
    )
    return { status: 'ok' } as const
  }
  if (prepare.status !== 'ready') return prepare
  const summary = await summarizeConversation(
    prepare.record,
    provider,
    input.action === 'conversation-ask' ? input.question : undefined,
    subject,
  )
  return db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const current = await store.read(tx)
        return commitConversationSummary(
          prepare.record,
          current,
          summary,
          input.action === 'conversation-ask',
          {
            permitted: (record) => conversationPermitted(scope, groupId, record),
            actorHasBinding: async () => !!(await activeBinding(scope, resource, groupId, subject)),
            save: (next) => store.save(tx, next),
          },
        )
      }),
    action === 'conversation-ask' ? { readOnly: true } : { readOnly: false },
  )
}

/** 群組指定摘要只私送已驗證且具有來源管理權的操作者。 */
export async function summarizeLineConversation(
  subject: string,
  destination: string,
  groupId: string,
  db = adminFirestore(),
  question?: string,
) {
  const store = conversations(db, destination, groupId)
  const resource = await db.runTransaction(async (tx) => (await store.read(tx))?.policy.resource, {
    readOnly: true,
  })
  if (!resource || resource.kind !== 'Repository') return
  const input = { resource: { kind: resource.kind, id: resource.id }, destination, groupId }
  const result = await operateConversation(
    subject,
    question
      ? { ...input, action: 'conversation-ask', question }
      : { ...input, action: 'conversation-summary' },
    db,
  )
  if (result.status !== 'ok') return
  if (question && 'summary' in result) return result.summary
  const checked = await operateConversation(subject, { ...input, action: 'conversation-query' }, db)
  if (checked.status === 'ok' && 'summary' in checked) return checked.summary
}

/** 收件人與群組政策在同一讀取交易內核對；通知畫面不另存聊天本文。 */
async function conversationRows<T>(
  subject: string,
  db: ReturnType<typeof adminFirestore>,
  state: 'pending' | 'managed',
  project: (record: Conversation, location: { destination: string; groupId: string }) => T[],
) {
  const rows: T[] = []
  // 每頁的授權交易完成後才讀下一頁，維持原回應順序及完整性。
  for await (const locations of conversationLocations(db, subject, state)) {
    const batches = await Promise.all(
      locations.map((location) =>
        db.runTransaction(
          (tx) =>
            withFirestoreTransactionScope(db, tx, async (scope) => {
              const record = await conversations(db, location.destination, location.groupId).read(
                tx,
              )
              if (
                !record ||
                record.policy.subject !== subject ||
                !(await conversationPermitted(scope, location.groupId, record))
              )
                return []
              return project(record, location)
            }),
          { readOnly: true },
        ),
      ),
    )
    for (const batch of batches) rows.push(...batch)
  }
  return rows
}

export async function conversationReviewInbox(subject: string, db = adminFirestore()) {
  const reviews = await conversationRows(subject, db, 'pending', (record, location) => {
    const base = {
      ...location,
      resource: record.policy.resource,
      policyId: record.policy.id,
    }
    const candidates = (awaitingEvidence(record) ? [] : (record.candidates ?? [])).filter(
      (c) => c.status === 'pending',
    )
    const ai = candidates.map((candidate) => ({
      ...base,
      messageId: candidate.id,
      sourceVersion: candidate.revision,
      text: candidate.title,
      candidate,
      sources: candidate.sources.map((id) => {
        const m = record.messages.find((m) => m.id === id)!
        return {
          id: m.id,
          at: m.at,
          text: candidateSourceText(m)!,
          author: m.author!,
          ...(m.attachment && { attachment: m.attachment, label: m.text }),
        }
      }),
    }))
    return [
      ...ai,
      ...record.messages
        .filter((row) => row.review === 'pending')
        .map((row) => ({
          ...location,
          resource: record.policy.resource,
          policyId: record.policy.id,
          messageId: row.id,
          sourceVersion: row.at,
          ...(row.attachment && { attachment: row.attachment }),
          text: row.text,
        })),
    ]
  })
  return {
    status: 'ok' as const,
    reviews: reviews.sort((a, b) => b.sourceVersion - a.sourceVersion),
  }
}

/** 工具與排程使用同一已確認來源投影；完成狀態屬於該版本工具事項。 */
export async function conversationTools(
  subject: string,
  db = adminFirestore(),
  includeDigestGroups = false,
) {
  const groups = await conversationRows(subject, db, 'managed', (record, location) => {
    const group = {
      ...location,
      policyId: record.policy.id,
      repositoryId: record.policy.resource.id,
    }
    return [
      {
        group,
        items: confirmedTools(record).map((row) => ({
          ...group,
          item: row.item,
          sourceId: record.policy.id + ':' + row.id,
          at: row.at,
          itemId: row.id,
          origin: row.origin,
          sourceVersion: row.version,
          completedAt: row.completedAt ?? null,
        })),
      },
    ]
  })
  return {
    status: 'ok' as const,
    items: groups.flatMap((g) => g.items).sort((a, b) => b.at - a.at),
    ...(includeDigestGroups && { digestGroups: groups.map((g) => g.group) }),
  }
}

import {
  conversationToolOperations,
  readConversationToolRows,
} from './conversation-tools.server.ts'
import { findPresentGroupBinding } from '../../../contexts/interaction/contracts/application.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import { randomUUID } from 'node:crypto'
import {
  readConversationReviewInbox,
  readConversationTools,
  prepareConversationOperation,
  commitConversationSummary,
  permitsConversationPolicy,
  permitsConversationScope,
  collectConversationBatch,
  extractPendingCandidates,
  processConversationSources,
  type ConversationSourceStore,
  summarizeConversation,
  type Conversation,
  type ConversationEvent,
  type ConversationInput,
  type Tool,
} from '../../../contexts/conversation/contracts/application.ts'
import { downloadConversationContent } from '../../../infrastructure/integrations/line/messaging/group/conversation-content.server.ts'
import { parseConversationMedia } from '../../../infrastructure/integrations/openai/conversation-media.server.ts'
import { extractConversationCandidates } from '../../../infrastructure/integrations/openai/conversation-candidates.server.ts'
import type { SummaryProvider } from '../../../contexts/conversation/contracts/index.ts'
import type { ResourceScope } from '../../../core/resource/scope.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  conversations,
  conversationLocations,
} from '../../../infrastructure/persistence/conversation/firestore/conversation.server.ts'
import { summarizeWithOpenAI } from '../../../infrastructure/integrations/openai/conversation-summary.server.ts'
import { lineGroupBindingAccess } from '../interaction/line-group-bindings.server.ts'
import { archiveLineAttachment } from './archive-line-attachment.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'
import { resolveLineResource } from './line-resource-scope.server.ts'

async function activeBinding(
  scope: TransactionScope,
  resource: ResourceScope,
  groupId: string,
  subject: string,
) {
  const resolved = await resolveLineResource(scope, resource, subject)
  if (resolved.status !== 'ok' || !permitsConversationScope(resolved.target)) return
  return findPresentGroupBinding(resource, groupId, resolved.target, lineGroupBindingAccess(scope))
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
      const { next, pendingPolicyId } = collectConversationBatch(record, events, Date.now())
      if (next !== record) store.save(tx, next)
      return {
        pendingPolicyId,
        archivePolicyId: next.policy.archiveAttachmentsToFiles ? next.policy.id : undefined,
      }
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
  const pending: (() => Promise<unknown>)[] = []
  for (const [groupId, batch] of groups) {
    const collected = await collectBatch(destination, groupId, batch, db)
    if (!collected) continue
    const { archivePolicyId, pendingPolicyId } = collected
    if (archivePolicyId) {
      for (const event of batch) {
        if (event.kind !== 'message' || !event.attachment) continue
        pending.push(() =>
          archiveLineAttachment(db, event, [destination, groupId, archivePolicyId], (tx) =>
            withFirestoreTransactionScope(db, tx, async (scope) => {
              const record = await conversations(db, destination, groupId).read(tx)
              if (
                record?.policy.id !== archivePolicyId ||
                !record.policy.archiveAttachmentsToFiles ||
                !record.policy.authors.includes(event.author) ||
                !record.messages.some(
                  (message) =>
                    message.id === event.id &&
                    message.at === event.at &&
                    message.attachment === event.attachment,
                ) ||
                !(await conversationPermitted(scope, groupId, record))
              )
                return
              const { resource, subject } = record.policy
              const repository = await readRepositorySummary(scope, resource.id, subject)
              if (repository?.ownerAccess?.canManage && !repository.archived)
                return { repositoryId: resource.id, ownerId: repository.ownerId, subject }
            }),
          ),
        )
      }
    }
    if (pendingPolicyId)
      pending.push(() => processLineConversationSources(destination, groupId, pendingPolicyId, db))
  }
  return async () => {
    const errors: unknown[] = []
    for (const work of pending) {
      try {
        await work()
      } catch (error) {
        errors.push(error)
      }
    }
    if (errors.length) throw new AggregateError(errors, '群組待處理來源需要重送')
  }
}

function conversationSourceStore(
  destination: string,
  groupId: string,
  policyId: string,
  db: ReturnType<typeof adminFirestore>,
): ConversationSourceStore {
  const store = conversations(db, destination, groupId)
  return {
    read: () =>
      db.runTransaction(
        (tx) =>
          withFirestoreTransactionScope(db, tx, async (scope) => {
            const record = await store.read(tx)
            if (
              record?.policy.id === policyId &&
              (await conversationPermitted(scope, groupId, record))
            )
              return record
          }),
        { readOnly: true },
      ),
    write: (apply) =>
      db.runTransaction((tx) =>
        withFirestoreTransactionScope(db, tx, async (scope) => {
          const record = await store.read(tx)
          if (
            record?.policy.id === policyId &&
            (await conversationPermitted(scope, groupId, record))
          )
            return apply(record, (next) => store.save(tx, next))
        }),
      ),
  }
}

function processLineConversationSources(
  destination: string,
  groupId: string,
  policyId: string,
  db: ReturnType<typeof adminFirestore>,
) {
  return processConversationSources(
    conversationSourceStore(destination, groupId, policyId, db),
    {
      download: downloadConversationContent,
      parse: (kind, label, bytes) =>
        parseConversationMedia(
          kind,
          label,
          Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength),
        ),
      reportBlocked: (status) => console.error('LINE 附件處理需修正服務配置', status),
    },
    extractConversationCandidates,
    randomUUID,
  )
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
          transfer: async (current, item, command) => {
            const operate = await conversationToolOperations(db, tx, scope, subject, current)
            const { status } = await operate(item, command)
            return { status: status === 'inactive' ? 'conflict' : status }
          },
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
    await processLineConversationSources(destination, groupId, prepare.record.policy.id, db)
    return { status: 'ok' } as const
  }
  if (prepare.status === 'recompute') {
    await extractPendingCandidates(
      conversationSourceStore(destination, groupId, prepare.record.policy.id, db),
      extractConversationCandidates,
      randomUUID,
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
  project: (
    record: Conversation,
    location: { destination: string; groupId: string },
    tools?: Tool[],
  ) => T[],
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
              const tools =
                state === 'managed'
                  ? await readConversationToolRows(db, tx, scope, subject, record)
                  : undefined
              return project(record, location, tools)
            }),
          { readOnly: true },
        ),
      ),
    )
    for (const batch of batches) rows.push(...batch)
  }
  return rows
}

export function conversationReviewInbox(subject: string, db = adminFirestore()) {
  return readConversationReviewInbox(subject, (viewer, state, project) =>
    conversationRows(viewer, db, state, project),
  )
}

export function conversationTools(
  subject: string,
  db = adminFirestore(),
  includeDigestGroups = false,
) {
  return readConversationTools(
    subject,
    (viewer, state, project) => conversationRows(viewer, db, state, project),
    includeDigestGroups,
  )
}

import { findPresentGroupBinding } from '../../../contexts/iam/contracts/application.ts'
import {
  conversationToolOperations,
  readConversationToolRows,
} from './conversation-tools.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import { randomUUID } from 'node:crypto'
import {
  activeConversationBinding,
  authorizeAttachmentArchive,
  collectAuthorizedBatch,
  conversationSourceStore,
  extractPendingCandidates,
  operateConversation as operate,
  permitsConversationPolicy,
  prepareConversationBatches,
  processConversationSources,
  readAuthorizedConversationRows,
  readConversationResponse,
  readConversationReviewInbox,
  readConversationTools,
} from '../../../contexts/repository/contracts/application.ts'
import type {
  Conversation,
  ConversationEvent,
  ConversationInput,
} from '../../../contexts/repository/contracts/application.ts'
import { downloadConversationContent } from '../../../infrastructure/integrations/line/messaging/group/conversation-content.server.ts'
import { parseConversationMedia } from '../../../infrastructure/integrations/openai/conversation-media.server.ts'
import { extractConversationCandidates } from '../../../infrastructure/integrations/openai/conversation-candidates.server.ts'
import type { SummaryProvider } from '../../../contexts/repository/contracts/index.ts'
import type { ResourceScope } from '../../../core/resource/scope.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import {
  adminFirestore,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/index.server.ts'
import {
  conversationLocations,
  scopedConversation,
} from '../../../infrastructure/persistence/repository/firestore/conversation.server.ts'
import { summarizeWithOpenAI } from '../../../infrastructure/integrations/openai/conversation-summary.server.ts'
import { lineGroupBindingAccess } from '../account/line-group-bindings.server.ts'
import { archiveLineAttachment } from './archive-line-attachment.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'
import { resolveLineResource } from './line-resource-scope.server.ts'

async function activeBinding(
  scope: TransactionScope,
  resource: ResourceScope,
  groupId: string,
  subject: string,
) {
  return activeConversationBinding(
    () => resolveLineResource(scope, resource, subject),
    (target) => findPresentGroupBinding(resource, groupId, target, lineGroupBindingAccess(scope)),
  )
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
  events: Array<ConversationEvent>,
  db: ReturnType<typeof adminFirestore>,
) {
  return firestoreUnitOfWork(db).run(async (scope) => {
    const store = scopedConversation(scope, destination, groupId)

    return collectAuthorizedBatch(
      events,
      store,
      (record) => conversationPermitted(scope, groupId, record),
      Date.now,
    )
  })
}

/** 同批的收回與收集先提交，供應商故障也不能阻止同批後續來源的失效。 */
export async function collectConversationEvents(
  destination: string,
  events: Array<{ groupId: string; event: ConversationEvent }>,
  db = adminFirestore(),
) {
  return prepareConversationBatches(events, {
    collect: (groupId, batch) => collectBatch(destination, groupId, batch, db),
    archive: (groupId, archivePolicyId, event) =>
      archiveLineAttachment(db, event, [destination, groupId, archivePolicyId], (scope) => {
        const store = scopedConversation(scope, destination, groupId)
        return authorizeAttachmentArchive(store.read, archivePolicyId, event, {
          permitted: (current) => conversationPermitted(scope, groupId, current),
          repository: (id, subject) => readRepositorySummary(scope, id, subject),
        })
      }),
    process: (groupId, policyId) =>
      processLineConversationSources(destination, groupId, policyId, db),
  })
}

function sources(
  destination: string,
  groupId: string,
  policyId: string,
  db: ReturnType<typeof adminFirestore>,
) {
  return conversationSourceStore(policyId, {
    snapshot: (work) => readFirestoreSnapshot(db, work),
    unit: firestoreUnitOfWork(db),
    store: (scope) => scopedConversation(scope, destination, groupId),
    permitted: (scope, record) => conversationPermitted(scope, groupId, record),
  })
}

function processLineConversationSources(
  destination: string,
  groupId: string,
  policyId: string,
  db: ReturnType<typeof adminFirestore>,
) {
  return processConversationSources(
    sources(destination, groupId, policyId, db),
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
  const { resource, groupId, destination } = input
  return operate(subject, input, {
    snapshot: (work) => readFirestoreSnapshot(db, work),
    unit: firestoreUnitOfWork(db),
    store: (scope) => scopedConversation(scope, destination, groupId),
    recipientSubject: async (id) => (await principalForLineAccount(id))?.subject,
    managedResource: (scope) => resolveLineResource(scope, resource, subject),
    activeBinding: (scope) => activeBinding(scope, resource, groupId, subject),
    permitted: (scope, record) => conversationPermitted(scope, groupId, record),
    tools: (scope, record) => conversationToolOperations(scope, subject, record),
    now: Date.now,
    newId: randomUUID,
    provide: provider,
    retry: (policyId) => processLineConversationSources(destination, groupId, policyId, db),
    recompute: (policyId) =>
      extractPendingCandidates(
        sources(destination, groupId, policyId, db),
        extractConversationCandidates,
        randomUUID,
      ),
  })
}

/** 群組指定摘要只私送已驗證且具有來源管理權的操作者。 */
export async function summarizeLineConversation(
  subject: string,
  destination: string,
  groupId: string,
  db = adminFirestore(),
  question?: string,
) {
  return readConversationResponse(
    destination,
    groupId,
    question,
    {
      snapshot: (work) => readFirestoreSnapshot(db, work),
      store: (scope) => scopedConversation(scope, destination, groupId),
    },
    (input) => operateConversation(subject, input, db),
  )
}

function conversationRows(db: ReturnType<typeof adminFirestore>) {
  return readAuthorizedConversationRows({
    locations: (subject, state) => conversationLocations(db, subject, state),
    snapshot: (work) => readFirestoreSnapshot(db, work),
    store: (scope, { destination, groupId }) => scopedConversation(scope, destination, groupId),
    permitted: conversationPermitted,
    tools: readConversationToolRows,
  })
}

export function conversationReviewInbox(subject: string, db = adminFirestore()) {
  return readConversationReviewInbox(subject, conversationRows(db))
}

export function conversationTools(
  subject: string,
  db = adminFirestore(),
  includeDigestGroups = false,
) {
  return readConversationTools(subject, conversationRows(db), includeDigestGroups)
}

import { chatLinks } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-chat-link.server.ts'
import { embed } from '../../../infrastructure/integrations/openai/embeddings/openai-embeddings.server.ts'
import { readDocument } from '../../../infrastructure/integrations/openai/files/openai-documents.server.ts'
import { assistantCheck } from '../../../contexts/communication/adapters/outbound/integrations/integrations-assistant-check.server.ts'
import { probeAssistant } from '../../../infrastructure/integrations/openai/responses/openai-responses.server.ts'
import { transcribeAudio } from '../../../infrastructure/integrations/openai/audio/openai-transcription.server.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import { readPrivateLineDestination } from '../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-line-identity.server.ts'
import { serverEnv } from '../../../environments/environment-server.server.ts'
import {
  conversationLocations,
  conversationSpend,
  nearestEvidence,
  scopedConversation,
} from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts'
import { budgetedProviders } from './line-messaging-conversation-providers.server.ts'
import { conversationMedia } from '../../../contexts/communication/adapters/outbound/integrations/integrations-conversation-media.server.ts'
import { conversationTransactions } from '../../dependencies/repository/firestore/repository-conversation.server.ts'
import { firestoreFiles } from '../../dependencies/content/firestore/content-files.server.ts'
import {
  activeConversationBinding,
  authorizeAttachmentArchive,
  checkAssistant,
  collectAuthorizedBatch,
  conversationSourceStore,
  dailyBudget,
  extractPendingCandidates,
  findPresentGroupBinding,
  operateConversation as operate,
  permitsConversationPolicy,
  prepareConversationBatches,
  processConversationSources,
  readAssistantSettings,
  readAuthorizedConversationRows,
  readConversationResponse,
  readConversationReviewInbox,
  readConversationTools,
  setRecording,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import {
  conversationToolOperations,
  readConversationToolRows,
} from './line-messaging-conversation-tools.server.ts'
import { principalForLineAccount } from '../account/account-principal.server.ts'
import { randomUUID } from 'node:crypto'
import type {
  Conversation,
  ConversationEvent,
  ConversationInput,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import { downloadConversationContent } from '../../../infrastructure/integrations/line/messaging/group/line-conversation-content.server.ts'
import { vectorModel } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-vector-state.adapter.ts'
import type { SummaryProvider } from '../../../contexts/communication/contracts/channel-public.api.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { lineGroupBindingAccess } from '../account/account-line-group-bindings.server.ts'
import { archiveLineAttachment } from './line-messaging-archive-line-attachment.server.ts'
import { readRepositorySummary } from '../repository/repository-collaboration.server.ts'
import { resolveLineResource } from './line-messaging-line-resource-scope.server.ts'

async function activeBinding(
  scope: TransactionScope,
  resource: ResourceScope,
  groupId: string,
  subject: string,
) {
  return activeConversationBinding(
    () => resolveLineResource(scope, resource, subject),
    async (target) => {
      const current = await findPresentGroupBinding(
        resource,
        groupId,
        target,
        lineGroupBindingAccess(scope),
      )
      return current && { revision: current.revision }
    },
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

/** Recheck both the policy owner and the sender against the current binding. */
export async function setGroupRecording(
  input: {
    destination: string
    groupId: string
    userId: string
    eventId: string
    timestamp: number
  },
  enabled: boolean,
) {
  const { destination, groupId, userId, eventId, timestamp } = input
  const principal = await principalForLineAccount(userId)
  if (!principal) return 'denied' as const
  return firestoreUnitOfWork().run((scope) => {
    const store = scopedConversation(scope, destination, groupId)
    return setRecording(
      { actor: principal.subject, enabled, eventId, at: timestamp },
      {
        read: store.read,
        save: store.save,
        now: Date.now,
        permitted: async (record, actor) => {
          if (!(await conversationPermitted(scope, groupId, record))) return false
          const binding = await activeBinding(scope, record.policy.resource, groupId, actor)
          return binding?.revision === record.policy.bindingRevision
        },
      },
    )
  })
}

async function collectBatch(
  destination: string,
  groupId: string,
  events: Array<ConversationEvent>,
  unit: ReturnType<typeof firestoreUnitOfWork>,
) {
  return unit.run(async (scope) => {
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
    collect: (groupId, batch) => collectBatch(destination, groupId, batch, firestoreUnitOfWork(db)),
    archive: (groupId, archivePolicyId, event) =>
      archiveLineAttachment(
        {
          ...conversationTransactions(db),
          writer: (target, scope) => firestoreFiles(db).writer(target, scope),
        },
        event,
        [destination, groupId, archivePolicyId],
        (scope) => {
          const store = scopedConversation(scope, destination, groupId)
          return authorizeAttachmentArchive(store.read, archivePolicyId, event, {
            permitted: (current) => conversationPermitted(scope, groupId, current),
            repository: (id, subject) => readRepositorySummary(scope, id, subject),
          })
        },
      ),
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
    ...conversationTransactions(db),
    store: (scope) => scopedConversation(scope, destination, groupId),
    permitted: (scope, record) => conversationPermitted(scope, groupId, record),
  })
}

export function conversationBudget(
  unit: ReturnType<typeof firestoreUnitOfWork>,
  destination: string,
  groupId: string,
  policyId: string,
  prepared?: Conversation,
) {
  return dailyBudget({
    unit,
    now: Date.now,
    limit: Number(serverEnv('CONVERSATION_DAILY_MICRO_USD') ?? 500000),
    store: (scope) => conversationSpend(scope, destination, groupId),
    authorized: async (scope) => {
      const live = await scopedConversation(scope, destination, groupId).read()
      return (
        !!live &&
        live.policy.id === policyId &&
        (!prepared ||
          (live.revision === prepared.revision &&
            live.policy.subject === prepared.policy.subject)) &&
        (await conversationPermitted(scope, groupId, live))
      )
    },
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
    conversationMedia(downloadConversationContent, (kind, bytes, task) =>
      kind === 'audio' ? transcribeAudio(bytes) : readDocument(kind, bytes, task),
    ),
    budgetedProviders(conversationBudget(firestoreUnitOfWork(db), destination, groupId, policyId))
      .candidateProvider,
    randomUUID,
  )
}

/** 管理者操作只針對已核准的資源；摘要在外部呼叫前後各核對政策與版本。 */
export async function operateConversation(
  subject: string,
  input: ConversationInput,
  db = adminFirestore(),
  provider?: SummaryProvider,
) {
  const { resource, groupId, destination } = input
  const transactions = conversationTransactions(db)
  const { unit } = transactions
  const budget = (record: Conversation) =>
    conversationBudget(unit, destination, groupId, record.policy.id, record)
  const account = (prepared: Conversation, characters: number, charge: boolean) =>
    unit.run(async (scope) => {
      const store = scopedConversation(scope, destination, groupId)
      const current = await store.read()
      if (
        !current ||
        current.policy.id !== prepared.policy.id ||
        current.revision !== prepared.revision ||
        current.policy.subject !== subject ||
        !(await conversationPermitted(scope, groupId, current))
      )
        return false
      const calls = current.questionCalls ?? 0
      if (charge && calls >= (current.policy.questionLimit ?? 100)) return false
      store.save({
        ...current,
        questionCalls: calls + Number(charge),
        questionCharacters: (current.questionCharacters ?? 0) + characters,
      })
      return true
    })
  return operate(subject, input, {
    ...transactions,
    store: (scope) => scopedConversation(scope, destination, groupId),
    recipientSubject: async (id) => (await principalForLineAccount(id))?.subject,
    managedResource: (scope) => resolveLineResource(scope, resource, subject),
    activeBinding: (scope) => activeBinding(scope, resource, groupId, subject),
    permitted: (scope, record) => conversationPermitted(scope, groupId, record),
    tools: (scope, record) => conversationToolOperations(scope, subject, record),
    now: Date.now,
    newId: randomUUID,
    provide:
      provider ?? ((payload, record) => budgetedProviders(budget(record)).summaryProvider(payload)),
    semantic: {
      embed: (texts, record) => embed(vectorModel, texts, budget(record)),
      nearest: (policy, vector) => nearestEvidence(db, destination, groupId, policy, vector),
    },
    group: (scope, id) => ({
      ...scopedConversation(scope, destination, id),
      permitted: (record) => conversationPermitted(scope, id, record),
    }),
    account,
    retry: (policyId) => processLineConversationSources(destination, groupId, policyId, db),
    recompute: (policyId) =>
      extractPendingCandidates(
        sources(destination, groupId, policyId, db),
        budgetedProviders(conversationBudget(unit, destination, groupId, policyId))
          .candidateProvider,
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

export async function canReadMemberAnswer(
  scope: TransactionScope,
  groupId: string,
  record: Conversation,
  subject: string,
  id: string,
) {
  if (
    !record.policy.memberAnswers?.some((m) => m.userId === id) ||
    !(await conversationPermitted(scope, groupId, record))
  )
    return false
  const repo = await readRepositorySummary(scope, record.policy.resource.id, subject)
  return !!repo && !repo.archived
}

export function conversationSettings(
  subject: string,
  input: Pick<ConversationInput, 'resource' | 'groupId'>,
) {
  const db = adminFirestore()
  return readAssistantSettings(subject, input.resource.id, {
    snapshot: (work) => readFirestoreSnapshot(db, work),
    binding: (scope) => activeBinding(scope, input.resource, input.groupId, subject),
    bot: async () => (await runtimeMessagingClient().getBotInfo()).userId,
    privateLine: (scope) => readPrivateLineDestination(chatLinks, scope, subject),
    read: (scope, destination) => scopedConversation(scope, destination, input.groupId).read(),
    permitted: (scope, record) => conversationPermitted(scope, input.groupId, record),
    configured: () => Boolean(serverEnv('OPENAI_API_KEY')?.trim()),
    now: Date.now,
  })
}

export function checkConversationAssistant(
  subject: string,
  input: Pick<ConversationInput, 'resource' | 'groupId'>,
) {
  const db = adminFirestore()
  return checkAssistant({
    snapshot: (work) => readFirestoreSnapshot(db, work),
    unit: firestoreUnitOfWork(db),
    binding: (scope) => activeBinding(scope, input.resource, input.groupId, subject),
    bot: async () => (await runtimeMessagingClient().getBotInfo()).userId,
    spend: (scope, destination) => conversationSpend(scope, destination, input.groupId),
    now: Date.now,
    limit: Number(serverEnv('CONVERSATION_DAILY_MICRO_USD') ?? 500000),
    check: assistantCheck(probeAssistant),
  })
}

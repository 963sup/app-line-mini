import type { ConversationEvidenceStore } from '../../../ports/out/conversation-services/conversation/evidence-store.ts'
import { collectEvidence } from '../../../../domain/conversation/evidence.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../../../core/transaction/unit-of-work.ts'
import { authorizedConversation } from '../../../queries/conversation-services/conversation/permits-conversation-policy.ts'
import {
  candidateSourceText,
  hasPendingEvidence,
  pendingConversationMedia,
  resolveConversationMedia,
} from '../../../../domain/conversation/conversation.ts'
import type {
  Conversation,
  ConversationEvent,
  ConversationMediaResolution,
} from '../../../../domain/conversation/conversation.ts'
import { applyCandidateChanges } from '../../../../domain/conversation/review-candidates.ts'
import type { CandidateProvider } from '../../../ports/out/conversation-services/conversation/candidate-provider.ts'
import type {
  ConversationMediaProvider,
  ConversationSourceStore,
} from '../../../ports/out/conversation-services/conversation/source-processing.ts'

export async function collectConversationBatch(
  record: Conversation,
  events: Array<ConversationEvent>,
  now: number,
  store: ConversationEvidenceStore,
) {
  const ids = [...new Set(events.map((e) => e.id))]
  const known = await store.load(record.policy.id, ids)
  const { next, writes } = collectEvidence(record, events, known, now)
  for (const row of writes) store.put(record.policy.id, record.policy.expiresAt, row)
  return { next, pendingPolicyId: hasPendingEvidence(next) ? next.policy.id : undefined }
}

/** Only the sources observed at the start of this work can be processed by this attempt. */
export async function processConversationSources(
  store: ConversationSourceStore,
  media: ConversationMediaProvider,
  extract: CandidateProvider,
  newId: () => string,
) {
  let snapshot = await store.read()
  if (!snapshot) return
  const pending = snapshot.messages.filter((message) => message.parsed?.state === 'pending')
  const failures: Array<unknown> = []
  for (const source of pending) {
    if (!source.attachment) continue
    snapshot = await store.read()
    if (!snapshot || !pendingConversationMedia(snapshot, source)) continue
    let result: ConversationMediaResolution
    try {
      const bytes = await media.download(source.id)
      snapshot = await store.read()
      if (!snapshot || !pendingConversationMedia(snapshot, source)) continue
      result =
        bytes instanceof Uint8Array
          ? await media.parse(source.attachment, source.text, bytes)
          : bytes
    } catch (error) {
      failures.push(error)
      continue
    }
    snapshot = await store.resolve(source, result)
    if (result && typeof result === 'object') media.reportBlocked(result.status)
  }
  if (snapshot?.extractionPending?.length) await extractPendingCandidates(store, extract, newId)
  if (failures.length) throw new AggregateError(failures, '附件暫時無法處理')
}

/** Provider calls run outside the transaction. A changed snapshot can be retried once per attempt. */
export async function extractPendingCandidates(
  store: ConversationSourceStore,
  provide: CandidateProvider,
  newId: () => string,
) {
  let record = await store.read()
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!record?.policy.candidateTimeZone || !record.extractionPending?.length) return
    const snapshot: Conversation = record
    const messages = snapshot.messages
      .flatMap((message) => {
        const text = candidateSourceText(message)
        return message.author && text
          ? [
              {
                id: message.id,
                at: message.at,
                text,
                authorIndex: snapshot.policy.authors.indexOf(message.author),
              },
            ]
          : []
      })
      .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
    const changes = await provide({
      timeZone: record.policy.candidateTimeZone,
      pending: record.extractionPending,
      candidates: record.candidates ?? [],
      messages,
    })
    record = await store.write((current, save) => {
      if (current.revision !== snapshot.revision) return current
      save(applyCandidateChanges(current, changes, newId))
    })
  }
  if (record?.extractionPending?.length) throw Error('群組來源持續變更，請重送待抽取工作')
}

/**
 * Persist every group's source batch before executing any external work. A failing attachment
 * cannot prevent a later group's collection/revocation from being durably observed.
 */
export async function prepareConversationBatches(
  events: Array<{ groupId: string; event: ConversationEvent }>,
  ports: {
    collect: (
      groupId: string,
      events: Array<ConversationEvent>,
    ) => Promise<{ archivePolicyId?: string; pendingPolicyId?: string } | undefined>
    archive: (
      groupId: string,
      policyId: string,
      event: Extract<ConversationEvent, { kind: 'message' | 'edit' }>,
    ) => Promise<unknown>
    process: (groupId: string, policyId: string) => Promise<unknown>
  },
) {
  const groups = new Map<string, Array<ConversationEvent>>()
  for (const { groupId, event } of events) {
    const batch = groups.get(groupId) ?? []
    batch.push(event)
    groups.set(groupId, batch)
  }
  const pending: Array<() => Promise<unknown>> = []
  for (const [groupId, batch] of groups) {
    const collected = await ports.collect(groupId, batch)
    if (!collected) continue
    const { archivePolicyId, pendingPolicyId } = collected
    if (archivePolicyId)
      for (const event of batch) {
        if (event.kind !== 'message' || !event.attachment) continue
        pending.push(() => ports.archive(groupId, archivePolicyId, event))
      }
    if (pendingPolicyId) pending.push(() => ports.process(groupId, pendingPolicyId))
  }
  return async () => {
    const errors: Array<unknown> = []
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

/** Apply the signed batch or remove the ineligible snapshot in the same attempt. */
export async function collectAuthorizedBatch(
  events: Array<ConversationEvent>,
  store: {
    read: () => Promise<Conversation | undefined>
    save: (next: Conversation) => void
    evidence: ConversationEvidenceStore
    remove: () => void
  },
  permitted: (record: Conversation) => Promise<boolean>,
  clock: () => number,
) {
  const record = await store.read()
  if (!record) return
  if (!(await permitted(record))) {
    store.remove()
    return
  }
  const { next, pendingPolicyId } = await collectConversationBatch(
    record,
    events,
    clock(),
    store.evidence,
  )
  if (next !== record) store.save(next)
  return {
    pendingPolicyId,
    archivePolicyId: next.policy.archiveAttachmentsToFiles ? next.policy.id : undefined,
  }
}

/** Pin each processing attempt to its original policy. Recheck before applying a provider result. */
export function conversationSourceStore(
  policyId: string,
  ports: {
    snapshot: UnitOfWork['run']
    unit: UnitOfWork
    store: (scope: TransactionScope) => {
      read: () => Promise<Conversation | undefined>
      save: (record: Conversation) => void
      evidence: ConversationEvidenceStore
    }
    permitted: (scope: TransactionScope, record: Conversation) => Promise<boolean>
  },
): ConversationSourceStore {
  const current = async (scope: TransactionScope) => {
    const store = ports.store(scope)
    const record = await authorizedConversation(await store.read(), { policyId }, (candidate) =>
      ports.permitted(scope, candidate),
    )
    return { record, save: store.save, evidence: store.evidence }
  }
  return {
    read: () => ports.snapshot(async (scope) => (await current(scope)).record),
    resolve: (source, result) =>
      ports.unit.run(async (scope) => {
        const { record, save, evidence } = await current(scope)
        if (!record) return
        const next = resolveConversationMedia(record, policyId, source, result)
        if (next === record) return record
        if (
          typeof result === 'string' &&
          record.policy.includeMediaInAnswers &&
          record.evidenceSequence !== undefined
        ) {
          const row = (await evidence.load(policyId, [source.id])).at(0)
          if (
            !row ||
            !('position' in row) ||
            row.id !== source.id ||
            row.at !== source.at ||
            !row.attachment
          )
            throw Error('附件來源已失效')
          evidence.put(policyId, record.policy.expiresAt, {
            ...row,
            content: { version: row.version, text: result },
          })
        }
        save(next)
        return next
      }),
    write: (apply) =>
      ports.unit.run(async (scope) => {
        const { record, save } = await current(scope)
        if (record) return apply(record, save)
      }),
  }
}

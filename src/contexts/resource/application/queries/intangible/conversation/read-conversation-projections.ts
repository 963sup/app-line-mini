import type { AssistantSettings } from '../../../ports/in/intangible/conversation/conversation-operation.ts'
import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../../core/transaction/unit-of-work.ts'
import { authorizedConversation } from './permits-conversation-policy.ts'
import { confirmedTools } from '../../../../domain/intangible/confirmed-item/confirmed-tools.ts'
import type { Tool } from '../../../../domain/intangible/confirmed-item/confirmed-tools.ts'
import {
  hasPendingEvidence,
  resolveReviewEvidence,
} from '../../../../domain/intangible/conversation/conversation.ts'
import type { Conversation } from '../../../../domain/intangible/conversation/conversation.ts'
import type { ReadConversationRows } from '../../../ports/out/intangible/conversation/read-conversation-rows.ts'

export async function readConversationReviewInbox(subject: string, readRows: ReadConversationRows) {
  const reviews = await readRows(subject, 'pending', (record, location) => {
    const base = {
      ...location,
      resource: record.policy.resource,
      policyId: record.policy.id,
    }
    const candidates = (hasPendingEvidence(record) ? [] : (record.candidates ?? [])).filter(
      (c) => c.status === 'pending',
    )
    const ai = candidates.flatMap((candidate) => {
      const evidence = resolveReviewEvidence(record, candidate)
      if (!evidence) return []
      return [
        {
          ...base,
          messageId: candidate.id,
          sourceVersion: candidate.revision,
          text: candidate.title,
          candidate,
          sources: evidence.map(({ message, text, author }) => ({
            id: message.id,
            at: message.at,
            text,
            author,
            ...(message.attachment && { attachment: message.attachment, label: message.text }),
          })),
        },
      ]
    })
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

/** Tools and scheduled digests share the same projection of current confirmed evidence. */
export async function readConversationTools(
  subject: string,
  readRows: ReadConversationRows,
  includeDigestGroups = false,
) {
  const groups = await readRows(subject, 'managed', (record, location, tools = []) => {
    const group = {
      ...location,
      policyId: record.policy.id,
      repositoryId: record.policy.resource.id,
    }
    return [
      {
        group,
        items: tools.map((row) => ({
          ...group,
          item: row.item,
          sourceId: record.policy.id + ':' + row.id,
          at: row.at,
          itemId: row.id,
          origin: row.origin,
          sourceVersion: row.version,
          completedAt: row.completedAt ?? null,
          ...(row.expense && { expense: row.expense }),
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

/** Keep historical confirmations readable when no destination record has been created. */
export async function resolveConversationToolRows(
  record: Conversation,
  connect: () => Promise<
    (
      row: Tool,
    ) => Promise<
      | { status: 'ok'; item?: Tool['item']; completedAt?: number; expense?: Tool['expense'] }
      | { status: 'not-found' | 'forbidden' | 'invalid' | 'conflict' | 'inactive' }
    >
  >,
): Promise<Array<Tool>> {
  const rows = confirmedTools(record)
  if (!rows.length) return rows
  const read = await connect()
  const resolved = await Promise.all(
    rows.map(async (row) => {
      const result = await read(row)
      if (result.status === 'not-found') return row
      if (result.status !== 'ok') return undefined
      if (!result.item) return row
      return {
        ...row,
        item: result.item,
        completedAt: result.completedAt,
        expense: result.expense,
      }
    }),
  )
  return resolved.filter((row) => row !== undefined)
}

type ConversationLocation = { destination: string; groupId: string }

/** Preserve page order and reauthorize each group and its tools within the same snapshot. */
export function readAuthorizedConversationRows(ports: {
  locations: (
    subject: string,
    state: 'pending' | 'managed',
  ) => AsyncIterable<ReadonlyArray<ConversationLocation>>
  snapshot: UnitOfWork['run']
  store: (
    scope: TransactionScope,
    location: ConversationLocation,
  ) => { read: () => Promise<Conversation | undefined> }
  permitted: (scope: TransactionScope, groupId: string, record: Conversation) => Promise<boolean>
  tools: (scope: TransactionScope, subject: string, record: Conversation) => Promise<Array<Tool>>
}): ReadConversationRows {
  return async <T>(
    subject: string,
    state: 'pending' | 'managed',
    project: (
      record: Conversation,
      location: ConversationLocation,
      tools?: Array<Tool>,
    ) => Array<T>,
  ) => {
    const rows: Array<T> = []
    for await (const locations of ports.locations(subject, state)) {
      const batches = await Promise.all(
        locations.map((location) =>
          ports.snapshot(async (scope) => {
            const record = await authorizedConversation(
              await ports.store(scope, location).read(),
              { subject },
              (candidate) => ports.permitted(scope, location.groupId, candidate),
            )
            if (!record) return []
            const tools =
              state === 'managed' ? await ports.tools(scope, subject, record) : undefined
            return project(record, location, tools)
          }),
        ),
      )
      for (const batch of batches) rows.push(...batch)
    }
    return rows
  }
}

/** Settings never return chat content, other authors’ identifiers or notice records. */
export async function readAssistantSettings(
  subject: string,
  repositoryId: string,
  ports: {
    snapshot: UnitOfWork['run']
    binding: (scope: TransactionScope) => Promise<{ revision: string } | undefined>
    bot: () => Promise<string>
    privateLine: (
      scope: TransactionScope,
    ) => Promise<{ to: string; destination: string } | undefined>
    read: (scope: TransactionScope, destination: string) => Promise<Conversation | undefined>
    permitted: (scope: TransactionScope, record: Conversation) => Promise<boolean>
    configured: () => boolean
    now: () => number
  },
): Promise<AssistantSettings | { status: 'bot-unavailable' | 'conflict' | 'forbidden' }> {
  if (!(await ports.snapshot(ports.binding))) return { status: 'forbidden' } as const
  const destination = await ports.bot().catch(() => undefined)
  if (!destination) return { status: 'bot-unavailable' } as const
  return ports.snapshot(async (scope) => {
    if (!(await ports.binding(scope))) return { status: 'forbidden' } as const
    const record = await ports.read(scope, destination)
    const base = { status: 'ok', destination, configured: ports.configured() } as const
    if (record && (await ports.permitted(scope, record))) {
      const { policy, messages } = record
      if (policy.resource.kind !== 'Repository' || policy.resource.id !== repositoryId)
        return { status: 'conflict' } as const
      return {
        ...base,
        state: 'active',
        policyId: policy.id,
        paused: policy.recording?.enabled === false,
        expiresAt: policy.expiresAt,
        owner: policy.subject === subject,
        authors: policy.authors.length,
        timeZone: policy.candidateTimeZone,
        media: !!policy.processAttachmentContent,
        metadata: !!policy.collectAttachmentMetadata,
        mediaAnswers: !!policy.includeMediaInAnswers,
        collected: messages.length,
        texts: messages.filter((m) => !m.attachment).length,
        covered: record.summary?.covered.length ?? 0,
        pending: new Set([
          ...(record.extractionPending ?? []),
          ...messages.filter((m) => m.parsed?.state === 'pending').map((m) => m.id),
        ]).size,
        blocked: messages.filter((m) => m.parsed?.state === 'blocked').length,
      } as const
    }
    const line = await ports.privateLine(scope)
    const expired =
      record?.policy.resource.kind === 'Repository' &&
      record.policy.resource.id === repositoryId &&
      record.policy.expiresAt <= ports.now()
    return {
      ...base,
      state: expired ? 'expired' : 'inactive',
      self: line?.destination === destination ? line.to : undefined,
    } as const
  })
}

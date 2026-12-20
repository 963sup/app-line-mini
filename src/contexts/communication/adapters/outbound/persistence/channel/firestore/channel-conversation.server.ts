import { currentVector, vectorKey } from './channel-vector-state.adapter.ts'
import { needsIndex } from './channel-index-state.adapter.ts'
import { embedding, evidenceTerms, similarity } from './channel-embedding.adapter.ts'
import type {
  Conversation,
  ConversationEvidence,
  ConversationEvidenceStore,
  CreationSession,
  DailySpend,
  PersonalSession,
} from '../../../../../contracts/channel-persistence.api.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { DocumentSnapshot, Firestore, Transaction } from 'firebase-admin/firestore'
import { FieldPath, FieldValue } from 'firebase-admin/firestore'
import {
  conversationMessageLimit,
  conversationWriteState,
  searchableSource,
} from '../../../../../contracts/channel-persistence.api.ts'

type Candidate = NonNullable<Conversation['candidates']>[number]
type StoredConversation = Omit<Conversation, 'candidates'> & {
  candidates?: Array<Omit<Candidate, 'sources'> & { sources: Buffer }>
}

/** 每個引用以一個位元組保存。索引與訊息陣列必須在同一次寫入產生。 */
function packCandidates(record: Conversation) {
  const positions = new Map(record.messages.map((m, index) => [m.id, index]))
  return record.candidates?.map((candidate) => ({
    ...candidate,
    sources: Buffer.from(
      candidate.sources.map((id) => {
        const index = positions.get(id)
        if (index === undefined || index >= conversationMessageLimit || index > 0xff)
          throw Error('候選來源超出訊息快照')
        return index
      }),
    ),
  }))
}

/** 政策與內容限同一個有期限的快照，交易可同時檢查綁定及摘要版本。 */
function conversations(db: Firestore, destination: string, groupId: string) {
  const id = stableTupleKey([destination, groupId])
  const ref = db.collection('lineConversations').doc(id)
  return {
    async read(tx: Transaction): Promise<Conversation | undefined> {
      const record = (await tx.get(ref)).data() as StoredConversation | undefined
      if (!record) return
      const { candidates, ...state } = record
      if (state.summary && !state.summary.range) throw Error('摘要缺少來源時間範圍')
      if (!candidates) return state
      return {
        ...state,
        candidates: candidates.map(({ sources, ...candidate }) => {
          if (!Buffer.isBuffer(sources)) throw Error('候選來源必須是快照位置')
          return {
            ...candidate,
            sources: Array.from(sources, (index) => {
              const message = index < 0 ? undefined : state.messages.at(index)
              if (!message) throw Error('缺少候選所引用的來源訊息')
              return message.id
            }),
          }
        }),
      }
    },
    /** 依交易所讀版本只推進游標，避免每次排程重寫全部來源。 */
    advanceDigest(tx: Transaction, nextAt: number) {
      tx.update(ref, { 'digest.nextAt': nextAt })
    },
    cacheDigest(
      tx: Transaction,
      cached: NonNullable<NonNullable<Conversation['digest']>['cached']>,
    ) {
      tx.update(ref, { 'digest.cached': cached })
    },
    save(tx: Transaction, input: Conversation) {
      const { record, reviewRecipient } = conversationWriteState(input)
      tx.set(ref, {
        ...record,
        ...(record.candidates && { candidates: packCandidates(record) }),
        destination,
        groupId,
        reviewRecipient,
        expiresAt: new Date(record.policy.expiresAt),
      })
    },
    /** 只有實際刪除該政策的交易才能留下撤銷事實。重送不改寫首位操作者。 */
    revoke(tx: Transaction, policyId: string, actor: string) {
      tx.create(db.collection('lineConversationRevocations').doc(policyId), {
        policyId,
        actor,
        at: FieldValue.serverTimestamp(),
        result: 'revoked',
      })
      tx.delete(ref)
    },
    remove(tx: Transaction) {
      tx.delete(ref)
    },
  }
}

/** 只投影候選來源位置，本文須經目前政策與綁定重新讀取。 */
export async function* conversationLocations(
  db: Firestore,
  subject: string,
  state: 'pending' | 'managed',
) {
  const field = {
    pending: 'reviewRecipient',
    managed: 'policy.subject',
  }[state]
  const query = db
    .collection('lineConversations')
    .where(field, '==', subject)
    .orderBy(FieldPath.documentId())
    .select('destination', 'groupId')
    .limit(20)
  let cursor: string | undefined
  for (;;) {
    const page = await (cursor ? query.startAfter(cursor) : query).get()
    if (page.empty) return
    yield page.docs.map((doc) => ({
      destination: String(doc.get('destination')),
      groupId: String(doc.get('groupId')),
    }))
    const last = page.docs.at(-1)
    if (page.size < 20 || !last) return
    cursor = last.id
  }
}

/** 以單欄索引定位到期訂閱；排程掃描只傳回 Bot 與群組 ID。 */
export async function dueDigestLocations(db: Firestore, now: number, limit: number) {
  const snapshot = await db
    .collection('lineConversations')
    .where('digest.nextAt', '<=', now)
    .orderBy('digest.nextAt')
    .limit(limit)
    .select('destination', 'groupId')
    .get()
  return snapshot.docs.map((doc) => ({
    destination: String(doc.get('destination')),
    groupId: String(doc.get('groupId')),
  }))
}

/** Content reads and conditional writes share the caller's current attempt. */
export function scopedConversation(scope: TransactionScope, destination: string, groupId: string) {
  const { db } = firestoreTransaction(scope)
  const active = () => firestoreTransaction(scope).transaction
  const store = conversations(db, destination, groupId)
  return {
    read: () => store.read(active()),
    evidence: evidenceStore(db, active, destination, groupId),
    save: (record: Conversation) => store.save(active(), record),
    advanceDigest: (nextAt: number) => store.advanceDigest(active(), nextAt),
    cacheDigest: (entry: Parameters<typeof store.cacheDigest>[1]) =>
      store.cacheDigest(active(), entry),
    remove: () => store.remove(active()),
    revoke: (id: string, actor: string) => store.revoke(active(), id, actor),
  }
}

/** Each replacement overwrites the old payload. A tombstone has no indexed position. */
function evidenceStore(
  db: Firestore,
  active: () => Transaction,
  destination: string,
  groupId: string,
): ConversationEvidenceStore {
  const rows = db
    .collection('lineConversations')
    .doc(stableTupleKey([destination, groupId]))
    .collection('lineConversationEvidence')
  const ref = (policyId: string, id: string) => rows.doc(stableTupleKey([policyId, id]))
  const keys = (policy: string, text: string) =>
    evidenceTerms(text).map((t) => stableTupleKey([policy, t]))
  function decode(doc: DocumentSnapshot, policyId: string): ConversationEvidence {
    const row = doc.get('source') as
      | ConversationEvidence
      | { id: string; removed: unknown }
      | undefined
    if (
      !row ||
      typeof row.id !== 'string' ||
      doc.get('policyId') !== policyId ||
      ref(policyId, row.id).id !== doc.id
    )
      throw Error('證據識別不符')
    if ('removed' in row) {
      if (row.removed !== true || doc.get('position') !== undefined) throw Error('收回標記不符')
      return { id: row.id, removed: true }
    }
    const { id, position, version, at, text, attachment, content } = row
    if (
      !Number.isSafeInteger(position) ||
      position < 1 ||
      position !== doc.get('position') ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      !Number.isFinite(at) ||
      typeof text !== 'string' ||
      (attachment !== undefined && !['image', 'audio', 'pdf', 'file'].includes(attachment))
    )
      throw Error('證據版本或內容不符')
    return {
      id,
      position,
      version,
      at,
      text,
      ...(attachment && { attachment }),
      ...(attachment && content && { content }),
    }
  }
  return {
    similarityFor(query) {
      const vector = embedding(query)
      return (text) => similarity(vector, embedding(text))
    },
    async load(policyId, ids) {
      if (!ids.length) return []
      const docs = await active().getAll(...ids.map((id) => ref(policyId, id)))
      return docs.flatMap((doc) => (doc.exists ? [decode(doc, policyId)] : []))
    },
    put(policyId, expiresAt, source) {
      const text =
        'position' in source ? (source.attachment ? source.content?.text : source.text) : undefined
      active().set(ref(policyId, source.id), {
        policyId,
        source,
        ...(text && {
          indexFormat: 1,
          indexedVersion: 'version' in source ? source.version : 0,
          terms: keys(policyId, text),
        }),
        expiresAt: new Date(expiresAt),
        ...('position' in source && { position: source.position }),
      })
    },
    async vectorPage(policy, before) {
      const q = rows.where('policyId', '==', policy).orderBy('position', 'desc')
      const docs = (await active().get((before === undefined ? q : q.startAfter(before)).limit(17)))
        .docs
      return {
        rows: docs.slice(0, 16).flatMap((doc) => {
          const row = decode(doc, policy)
          return 'position' in row &&
            !currentVector(
              policy,
              doc.get('policyId'),
              row.version,
              doc.get('vectorVersion'),
              doc.get('vectorKey'),
            )
            ? [row]
            : []
        }),
        ...(docs.length > 16 && { before: Number(docs[15].get('position')) }),
      }
    },
    vectorPut(policy, id, version, vector) {
      active().update(ref(policy, id), {
        vector: FieldValue.vector(vector),
        vectorVersion: version,
        vectorKey,
      })
    },
    async reindex(policyId, before, now, media) {
      const query = rows.where('policyId', '==', policyId).orderBy('position', 'desc')
      const docs = (
        await active().get((before === undefined ? query : query.startAfter(before)).limit(101))
      ).docs
      let updated = 0
      for (const doc of docs.slice(0, 100)) {
        const row = searchableSource(decode(doc, policyId), {
          processAttachmentContent: media,
          includeMediaInAnswers: media,
        })
        if (
          !row ||
          !needsIndex(
            true,
            doc.get('expiresAt')?.toMillis(),
            now,
            row.version,
            doc.get('indexedVersion'),
            doc.get('indexFormat'),
          )
        )
          continue
        active().update(doc.ref, {
          terms: keys(policyId, row.text),
          indexedVersion: row.version,
          indexFormat: 1,
        })
        updated++
      }
      return { updated, ...(docs.length > 100 && { before: Number(docs[99].get('position')) }) }
    },
    async lookup(policyId, query, afterId) {
      const terms = keys(policyId, query).slice(0, 20)
      if (!terms.length) return []
      const base = rows.where('terms', 'array-contains-any', terms).orderBy(FieldPath.documentId())
      const snapshot = await active().get(
        (afterId ? base.startAfter(ref(policyId, afterId).id) : base).limit(60),
      )
      return snapshot.docs.map((doc) => decode(doc, policyId))
    },
    async page(policyId, before, limit) {
      const query = rows.where('policyId', '==', policyId).orderBy('position', 'desc')
      const snapshot = await active().get(
        (before === undefined ? query : query.startAfter(before)).limit(limit),
      )
      return snapshot.docs.map((doc) => decode(doc, policyId))
    },
  }
}

export async function nearestEvidence(
  db: Firestore,
  destination: string,
  groupId: string,
  policy: string,
  vector: Array<number>,
) {
  const rows = db
    .collection('lineConversations')
    .doc(stableTupleKey([destination, groupId]))
    .collection('lineConversationEvidence')
  const found = await rows
    .where('policyId', '==', policy)
    .findNearest('vector', vector, { limit: 10, distanceMeasure: 'COSINE' })
    .get()
  return found.docs.flatMap((doc) => {
    const row = doc.get('source') as ConversationEvidence
    return 'position' in row &&
      currentVector(
        policy,
        doc.get('policyId'),
        row.version,
        doc.get('vectorVersion'),
        doc.get('vectorKey'),
      )
      ? [{ id: row.id, version: row.version }]
      : []
  })
}

export function personalSession(
  scope: TransactionScope,
  destination: string,
  user: string,
  subject: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = db
    .collection('linePersonalSessions')
    .doc(stableTupleKey([destination, user, subject]))
  return {
    read: async () => (await transaction.get(ref)).get('state') as PersonalSession | undefined,
    save: (state: PersonalSession) => {
      transaction.set(ref, {
        state,
        expiresAt: new Date(Math.max(state.last, state.until) + 600000),
      })
    },
  }
}

export function conversationSpend(
  scope: TransactionScope,
  destination: string,
  groupId: string,
): DailySpend {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = (day: string) =>
    db.collection('lineConversationSpend').doc(stableTupleKey([destination, groupId, day]))
  return {
    async read(day) {
      const snapshot = await transaction.get(ref(day))
      if (!snapshot.exists) return 0
      const value: unknown = snapshot.get('microUsd')
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
        throw Error('群組用量無效')
      return value
    },
    save(day, microUsd) {
      transaction.set(ref(day), { day, microUsd })
    },
  }
}

/** The create flow and the selected note group expire independently. */
export function creationSession(
  scope: TransactionScope,
  bot: string,
  user: string,
  subject: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = db
    .collection('linePersonalSessions')
    .doc(stableTupleKey([bot, user, subject, 'creation']))
  return {
    read: async () => (await transaction.get(ref)).get('state') as CreationSession | undefined,
    save: (state: CreationSession) =>
      transaction.set(ref, { state, expiresAt: new Date(state.expires) }),
  }
}

import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { FieldPath, FieldValue } from 'firebase-admin/firestore'
import { awaitingEvidence } from '../../../../contexts/repository/contracts/persistence.ts'
import type { Conversation } from '../../../../contexts/repository/contracts/persistence.ts'

type Candidate = NonNullable<Conversation['candidates']>[number]
type StoredConversation = Omit<Conversation, 'candidates'> & {
  candidates?: Array<Omit<Candidate, 'sources'> & { sources: Buffer }>
}

/** 一個快照最多一百則訊息，每個引用只需一個位元組。索引與訊息陣列必須在同一次寫入產生。 */
function packCandidates(record: Conversation) {
  const positions = new Map(record.messages.map((m, index) => [m.id, index]))
  return record.candidates?.map((candidate) => ({
    ...candidate,
    sources: Buffer.from(
      candidate.sources.map((id) => {
        const index = positions.get(id)
        if (index === undefined || index >= 100) throw Error('候選來源超出訊息快照')
        return index
      }),
    ),
  }))
}

/** 政策與內容限同一個有期限的快照，交易可同時檢查綁定及摘要版本。 */
export function conversations(db: Firestore, destination: string, groupId: string) {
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
    save(tx: Transaction, record: Conversation) {
      // 任一來源或人工決策異動後，不保留舊摘要作為重送快取。
      if (record.digest?.cached && record.digest.cached.revision !== record.revision) {
        const digest = { ...record.digest }
        delete digest.cached
        record = { ...record, digest }
      }
      const pending = awaitingEvidence(record)
      tx.set(ref, {
        ...record,
        ...(record.candidates && { candidates: packCandidates(record) }),
        destination,
        groupId,
        reviewRecipient:
          record.messages.some((message) => message.review === 'pending') ||
          (!pending && record.candidates?.some((c) => c.status === 'pending'))
            ? record.policy.subject
            : null,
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
  const { db, transaction } = firestoreTransaction(scope)
  const store = conversations(db, destination, groupId)
  return {
    read: () => store.read(transaction),
    save: (record: Conversation) => store.save(transaction, record),
    advanceDigest: (nextAt: number) => store.advanceDigest(transaction, nextAt),
    cacheDigest: (entry: Parameters<typeof store.cacheDigest>[1]) =>
      store.cacheDigest(transaction, entry),
    remove: () => store.remove(transaction),
    revoke: (id: string, actor: string) => store.revoke(transaction, id, actor),
  }
}

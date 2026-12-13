import { dueDigestItems } from '../../../contexts/automation/contracts/application.ts'
import { readConversationToolRows } from './conversation-tools.server.ts'
import { conversationDigestPush } from '../../../infrastructure/integrations/line/messaging/group/conversation-delivery.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  commitDigestPeriod,
  enqueueDueDigests,
  resolveDigestContent,
  authorizedDigest,
  finishDigestContent,
} from '../../../contexts/conversation/contracts/application.ts'
import type { SummaryProvider } from '../../../contexts/conversation/contracts/index.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  deliveryOutbox,
  type DigestLocation,
  type Delivery,
} from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { summarizeWithOpenAI } from '../../../infrastructure/integrations/openai/conversation-summary.server.ts'
import {
  conversations,
  dueDigestLocations,
} from '../../../infrastructure/persistence/conversation/firestore/conversation.server.ts'
import { readFirestoreInterfaceLocale } from '../../dependencies/account/firestore/profile.server.ts'
import type { InterfaceLocale } from '../../../contexts/account/contracts/index.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import { conversationPermitted } from './line-conversation.server.ts'

/** 推進每日游標與建立同一期的派送工作原子提交。以訂閱游標辨識欠處理的時段，逾窗亦留下到期工作紀錄。 */
export async function enqueueConversationDigests(db: Firestore, clock = Date.now) {
  return enqueueDueDigests(
    clock(),
    (cutoff, limit) => dueDigestLocations(db, cutoff, limit),
    (location, cutoff) => {
      const store = conversations(db, location.destination, location.groupId)
      return db.runTransaction((tx) =>
        withFirestoreTransactionScope(db, tx, async (scope) => {
          const record = await store.read(tx)
          const now = clock()
          let locale: InterfaceLocale = 'zh-TW'
          return commitDigestPeriod(record, cutoff, now, {
            permitted: async (current) => {
              const permitted = await conversationPermitted(scope, location.groupId, current, now)
              if (permitted)
                locale =
                  (await readFirestoreInterfaceLocale(current.policy.subject, scope)) ?? 'zh-TW'
              return permitted
            },
            remove: () => store.remove(tx),
            enqueue: (period, expiresAt, state) =>
              deliveryOutbox(db).addDigest(
                tx,
                { ...location, ...period, locale },
                expiresAt,
                now,
                state,
              ),
            advance: (nextAt) => store.advanceDigest(tx, nextAt),
          })
        }),
      )
    },
  )
}

/** 每次重試重驗身分、單一群組及期限。快取限同一期與同一業務版本，推論期間的異動須重新處理。 */
export async function resolveConversationDigest(
  db: Firestore,
  job: DigestLocation,
  clock = Date.now,
  provide: SummaryProvider = summarizeWithOpenAI,
): Promise<Delivery | undefined> {
  const store = conversations(db, job.destination, job.groupId)
  const read = async (scope: TransactionScope, tx: Transaction) => {
    const record = await store.read(tx)
    const now = clock()
    return authorizedDigest(record, job, now, (current) =>
      conversationPermitted(scope, job.groupId, current, now),
    )
  }
  return resolveDigestContent(job.slot, {
    prepare: () =>
      db.runTransaction((tx) => withFirestoreTransactionScope(db, tx, (scope) => read(scope, tx)), {
        readOnly: true,
      }),
    subjectFor: async (recipient) => (await principalForLineAccount(recipient))?.subject,
    provide,
    commit: (prepared, recipientSubject, content) =>
      db.runTransaction((tx) =>
        withFirestoreTransactionScope(db, tx, async (scope) => {
          const current = await read(scope, tx)
          if (!current) return
          const rows = await readConversationToolRows(
            db,
            tx,
            scope,
            current.record.policy.subject,
            current.record,
          )
          const outstanding = dueDigestItems(
            rows,
            job.slot,
            current.record.policy.candidateTimeZone ?? 'UTC',
          ).map((row) => row.item)
          const result = finishDigestContent(
            current,
            prepared,
            recipientSubject,
            job.slot,
            content.summary,
            (entry) => store.cacheDigest(tx, entry),
            outstanding,
          )
          if (result)
            return conversationDigestPush(
              prepared.subscription.recipient,
              { groupId: job.groupId, resourceId: current.record.policy.resource.id },
              content.from,
              job.slot,
              result.summary,
              result.outstanding,
              job.locale ?? 'zh-TW',
            )
        }),
      ),
  })
}

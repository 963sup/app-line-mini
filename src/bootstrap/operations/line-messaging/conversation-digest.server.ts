import {
  publishDigestContent,
  scheduleDueConversations,
} from '../../../contexts/repository/contracts/application.ts'
import { readConversationToolRows } from './conversation-tools.server.ts'
import { conversationDigestPush } from '../../../infrastructure/integrations/line/messaging/group/conversation-delivery.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { SummaryProvider } from '../../../contexts/repository/contracts/index.ts'
import { firestoreUnitOfWork, readFirestoreSnapshot } from '../../../infrastructure/index.server.ts'
import { deliveryOutbox } from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import type {
  Delivery,
  DigestLocation,
} from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { summarizeWithOpenAI } from '../../../infrastructure/integrations/openai/conversation-summary.server.ts'
import {
  dueDigestLocations,
  scopedConversation,
} from '../../../infrastructure/persistence/repository/firestore/conversation.server.ts'
import { readFirestoreInterfaceLocale } from '../../dependencies/account/firestore/profile.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import { conversationPermitted } from './line-conversation.server.ts'

/** 推進每日游標與建立同一期的派送工作原子提交。以訂閱游標辨識欠處理的時段，逾窗亦留下到期工作紀錄。 */
export async function enqueueConversationDigests(db: Firestore, clock = Date.now) {
  return scheduleDueConversations({
    clock,
    due: (cutoff, limit) => dueDigestLocations(db, cutoff, limit),
    unit: firestoreUnitOfWork(db),
    store: (scope, location) => scopedConversation(scope, location.destination, location.groupId),
    permitted: conversationPermitted,
    enqueue: async (scope, job, subject, expiresAt, now, state) => {
      const locale = (await readFirestoreInterfaceLocale(subject, scope)) ?? 'zh-TW'
      deliveryOutbox(db).addDigest(scope, { ...job, locale }, expiresAt, now, state)
    },
  })
}

/** 每次重試重驗身分、單一群組及期限。快取限同一期與同一業務版本，推論期間的異動須重新處理。 */
export async function resolveConversationDigest(
  db: Firestore,
  job: DigestLocation,
  clock = Date.now,
  provide: SummaryProvider = summarizeWithOpenAI,
): Promise<Delivery | undefined> {
  return publishDigestContent(job, {
    clock,
    provide,
    snapshot: (work) => readFirestoreSnapshot(db, work),
    unit: firestoreUnitOfWork(db),
    store: (scope) => scopedConversation(scope, job.destination, job.groupId),
    permitted: conversationPermitted,
    subjectFor: async (recipient) => (await principalForLineAccount(recipient))?.subject,
    tools: readConversationToolRows,
    render: (recipient, resourceId, from, result) =>
      conversationDigestPush(
        recipient,
        { groupId: job.groupId, resourceId },
        from,
        job.slot,
        result.summary,
        result.outstanding,
        job.locale ?? 'zh-TW',
      ),
  })
}

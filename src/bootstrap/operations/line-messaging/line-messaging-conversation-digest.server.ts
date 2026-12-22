import { budgetedProviders } from './line-messaging-conversation-providers.server.ts'
import {
  publishDigestContent,
  scheduleDueConversations,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import { readConversationToolRows } from './line-messaging-conversation-tools.server.ts'
import { conversationDigestPush } from '../../../contexts/communication/adapters/outbound/messaging/line/messaging-conversation-summary.server.ts'
import type {
  conversationTransactions,
  digestSchedule,
} from '../../dependencies/repository/firestore/repository-conversation.server.ts'
import type { SummaryProvider } from '../../../contexts/communication/contracts/channel-public.api.ts'
import type {
  Delivery,
  DigestLocation,
} from '../../dependencies/line-messaging/firestore/line-messaging-queues.server.ts'
import { scopedConversation } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts'
import { readFirestoreInterfaceLocale } from '../../dependencies/account/firestore/account-profile.server.ts'
import { principalForLineAccount } from '../account/account-principal.server.ts'
import {
  conversationBudget,
  conversationPermitted,
} from './line-messaging-line-conversation.server.ts'

/** 推進每日游標與建立同一期的派送工作原子提交。以訂閱游標辨識欠處理的時段，逾窗亦留下到期工作紀錄。 */
export async function enqueueConversationDigests(
  ports: ReturnType<typeof digestSchedule>,
  clock = Date.now,
) {
  return scheduleDueConversations({
    clock,
    due: ports.due,
    unit: ports.unit,
    store: (scope, location) => scopedConversation(scope, location.destination, location.groupId),
    permitted: conversationPermitted,
    enqueue: async (scope, job, subject, expiresAt, now, state) => {
      const locale = (await readFirestoreInterfaceLocale(subject, scope)) ?? 'zh-TW'
      ports.addDigest(scope, { ...job, locale }, expiresAt, now, state)
    },
  })
}

/** 每次重試重驗身分、單一群組及期限。快取限同一期與同一業務版本，推論期間的異動須重新處理。 */
export async function resolveConversationDigest(
  ports: ReturnType<typeof conversationTransactions>,
  job: DigestLocation,
  clock = Date.now,
  provide?: SummaryProvider,
): Promise<Delivery | undefined> {
  return publishDigestContent(job, {
    clock,
    provide:
      provide ??
      budgetedProviders(conversationBudget(ports.unit, job.destination, job.groupId, job.policyId))
        .summaryProvider,
    snapshot: ports.snapshot,
    unit: ports.unit,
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
        job.locale,
      ),
  })
}

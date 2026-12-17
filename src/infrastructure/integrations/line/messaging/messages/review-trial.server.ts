import type {
  TrialCase,
  TrialIntent,
  TrialParticipants,
} from '../../../../../contexts/iam/contracts/index.ts'
import { isInputRecord as object } from '../../../../../core/operation/record.ts'
import { reviewPrompt } from './review.ts'
import { deliveryRetryKey } from '../delivery/retry-protocol.server.ts'

/** Only signed, active private messages. Never take a recipient or role from postback data. */
export function trialEvent(destination: string, event: Record<string, unknown>) {
  if (
    event.mode !== 'active' ||
    !object(event.source) ||
    event.source.type !== 'user' ||
    typeof event.source.userId !== 'string' ||
    typeof event.webhookEventId !== 'string' ||
    !event.webhookEventId
  )
    return
  const id = deliveryRetryKey(['trial', destination, event.webhookEventId])
  let intent: TrialIntent
  if (event.type === 'message' && object(event.message) && event.message.type === 'text') {
    if (event.message.text === '申請開通') intent = { type: 'submit', caseId: id }
    else if (event.message.text === '查詢進度') intent = { type: 'read' }
    else return
  } else if (
    event.type === 'postback' &&
    object(event.postback) &&
    typeof event.postback.data === 'string'
  ) {
    const match = /^review:(yes|no):([0-9a-f-]{36})$/.exec(event.postback.data)
    if (!match) return
    intent = { type: match[1] === 'yes' ? 'approve' : 'reject', caseId: match[2] }
  } else return
  return { id, sender: event.source.userId, intent }
}

export const trialStatus = {
  empty: '尚未申請。',
  pending: '已送件，等待人工審核。',
  approved: '企業核對通過。',
  rejected: '未通過：企業名稱與登記資料不符，請修正後重送。',
  withdrawn: '已撤回。',
} as const

/** Build the private push for an accepted transition, preserving the original case ID. */
export function trialPush(pair: TrialParticipants, next: TrialCase) {
  const reference = '測試企業有限公司 · r1 · ' + next.caseId.slice(0, 8) + '\n'
  const pending = next.status === 'pending'
  const message = pending
    ? reviewPrompt(
        reference + '企業名稱與登記資料相符嗎？\nYES 通過 ／ NO 名稱不符',
        'review:yes:' + next.caseId,
        'review:no:' + next.caseId,
      )
    : { type: 'text' as const, text: reference + trialStatus[next.status] }
  return { to: pending ? pair.reviewer : pair.owner, messages: [message] }
}

import { isTrialParticipant, trialRecipient } from '../../../contracts/organization-public.api.ts'
import type {
  TrialCase,
  TrialIntent,
  TrialParticipants,
} from '../../../contracts/organization-public.api.ts'
import { isInputRecord } from '../../../../../core/operation/operation-record.core.ts'

export function reviewTrialChannel<TMessage>(
  deliveryRetryKey: (parts: ReadonlyArray<string>) => string,
  reviewPrompt: (text: string, yes: string, no: string) => TMessage,
) {
  /** Only signed, active private messages. Never take a recipient or role from postback data. */
  function trialEvent(destination: string, event: Record<string, unknown>) {
    if (
      event.mode !== 'active' ||
      !isInputRecord(event.source) ||
      event.source.type !== 'user' ||
      typeof event.source.userId !== 'string' ||
      typeof event.webhookEventId !== 'string' ||
      !event.webhookEventId
    )
      return
    const id = deliveryRetryKey(['trial', destination, event.webhookEventId])
    let intent: TrialIntent
    if (event.type === 'message' && isInputRecord(event.message) && event.message.type === 'text') {
      if (event.message.text === '申請開通') intent = { type: 'submit', caseId: id }
      else if (event.message.text === '查詢進度') intent = { type: 'read' }
      else return
    } else if (
      event.type === 'postback' &&
      isInputRecord(event.postback) &&
      typeof event.postback.data === 'string'
    ) {
      const match = /^review:(yes|no):([0-9a-f-]{36})$/.exec(event.postback.data)
      if (!match) return
      intent = { type: match[1] === 'yes' ? 'approve' : 'reject', caseId: match[2] }
    } else return
    return { id, sender: event.source.userId, intent }
  }

  const trialStatus = {
    empty: '尚未申請。',
    pending: '已送件，等待人工審核。',
    approved: '企業核對通過。',
    rejected: '未通過：企業名稱與登記資料不符，請修正後重送。',
    withdrawn: '已撤回。',
  } as const

  /** Build the private push for an accepted transition, preserving the original case ID. */
  function trialPush(pair: TrialParticipants, next: TrialCase) {
    const reference = '測試企業有限公司 · r1 · ' + next.caseId.slice(0, 8) + '\n'
    const pending = next.status === 'pending'
    const message = pending
      ? reviewPrompt(
          reference + '企業名稱與登記資料相符嗎？\nYES 通過 ／ NO 名稱不符',
          'review:yes:' + next.caseId,
          'review:no:' + next.caseId,
        )
      : { type: 'text' as const, text: reference + trialStatus[next.status] }
    return { to: trialRecipient(pair, next.status), messages: [message] }
  }

  type TrialChannel = TrialParticipants & { bot: string; key: string }

  /** Translate signed private events only, verifying this runtime channel once per eligible batch. */
  async function receiveTrialBatch(
    batch: { destination: string; events: ReadonlyArray<Record<string, unknown>> },
    pair: TrialChannel | undefined,
    verify: (destination: string) => Promise<unknown>,
    apply: (
      input: NonNullable<ReturnType<typeof trialEvent>>,
      pair: TrialChannel,
    ) => Promise<keyof typeof trialStatus | 'invalid' | undefined>,
    reply: (token: string, text: string) => Promise<void>,
  ) {
    if (!pair || pair.bot !== batch.destination) return
    let verified = false
    for (const event of batch.events) {
      const input = trialEvent(batch.destination, event)
      if (!input || !isTrialParticipant(pair, input.sender)) continue
      if (!verified) {
        await verify(batch.destination)
        verified = true
      }
      const status = await apply(input, pair)
      if (status && typeof event.replyToken === 'string' && event.replyToken)
        await reply(
          event.replyToken,
          status === 'invalid'
            ? '此操作無效或案件已處理，請輸入「查詢進度」。'
            : trialStatus[status],
        )
    }
  }

  /** Persisted channel keys bind a delayed push to the original sandbox configuration. */
  async function verifyTrialDelivery(
    channel: TrialChannel | undefined,
    guard: string,
    eligible: (pair: TrialChannel, caseId: string, status: string) => Promise<boolean>,
    verify: (bot: string) => Promise<unknown>,
  ) {
    const [, key, caseId, status] = guard.split(':')
    if (!channel || channel.key !== key || !(await eligible(channel, caseId, status))) return false
    await verify(channel.bot)
    return true
  }

  return { trialEvent, trialPush, trialStatus, receiveTrialBatch, verifyTrialDelivery }
}

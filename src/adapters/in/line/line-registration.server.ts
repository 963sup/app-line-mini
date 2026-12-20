import { isInputRecord } from '../../../core/operation/operation-record.core.ts'
import type { WebhookBatch } from './line-payload.adapter.ts'
import type {
  RegistrationInput,
  RegistrationResult,
} from '../../../contexts/governance/contracts/iam-public.api.ts'

const replies = {
  created: ['done', '註冊成功', '你的工作區帳戶已準備就緒。'],
  registered: ['done', '你已經有工作區帳號', '直接開啟工作區即可。'],
  cancelled: ['restart', '已取消註冊', '這次沒有建立帳戶。'],
  expired: ['restart', '確認已逾時', '請重新註冊，再確認你的帳戶。'],
  stale: ['restart', '這張確認卡已失效', '請重新註冊或使用最新確認卡。'],
  profileUnavailable: ['restart', '無法取得 LINE 名稱', '請確認 LINE 個人資料後，重新註冊。'],
  conflict: [
    'conflict',
    '需要確認帳戶綁定',
    '請確認使用原本的 LINE 帳號；若仍無法登入，請聯絡客服。',
  ],
} as const

type RegistrationCard =
  | {
      step: 'confirm'
      title: string
      description: string
      displayName: string
      username: string
      confirmData: string
      cancelData: string
    }
  | { step: (typeof replies)[keyof typeof replies][0]; title: string; description: string }

export type RegistrationReply = (
  token: string,
  text: string,
  card?: RegistrationCard,
) => Promise<void>

export async function receiveRegistration(
  batch: WebhookBatch,
  reserved: ReadonlySet<string>,
  reply: RegistrationReply,
  verify: (destination: string) => Promise<void>,
  ports: {
    link?:
      | ((
          input:
            | { subject: string; observed: number; kind: 'begin' | 'unlink' }
            | { subject: string; observed: number; kind: 'confirm'; code: string },
        ) => Promise<{ kind: string; secret?: string } | undefined>)
      | undefined
    principal?: (id: string) => Promise<{ subject: string } | undefined>
    preference: (input: {
      channel?: 'telegram'
      to: string
      destination: string
      observedAt: number
      enabled: boolean
    }) => Promise<boolean>
    profileName: (subject: string) => Promise<string | undefined>
    register: (subject: string, input: RegistrationInput) => Promise<RegistrationResult>
  },
) {
  const { destination } = batch
  let verified = false
  for (const event of batch.events) {
    if (
      event.mode === 'active' &&
      isInputRecord(event.source) &&
      event.source.type === 'user' &&
      typeof event.source.userId === 'string' &&
      /^U[0-9a-f]{32}$/i.test(event.source.userId) &&
      typeof event.timestamp === 'number' &&
      Number.isSafeInteger(event.timestamp)
    ) {
      const text =
        event.type === 'message' &&
        isInputRecord(event.message) &&
        event.message.type === 'text' &&
        typeof event.message.text === 'string'
          ? event.message.text.trim()
          : undefined
      if (text === '通知設定') continue
      const code = text && /^確認 Telegram ([A-Za-z0-9_-]{24})$/.exec(text)?.[1]
      if (
        text === '綁定 Telegram' ||
        text === '解除 Telegram' ||
        text?.startsWith('確認 Telegram')
      ) {
        if (typeof event.replyToken !== 'string' || !event.replyToken) continue
        if (!verified) {
          await verify(destination)
          verified = true
        }
        const actor = await ports.principal?.(event.source.userId)
        const base = { subject: actor?.subject ?? '', observed: event.timestamp }
        const result =
          actor &&
          isInputRecord(event.message) &&
          !event.message.quoteToken &&
          (code || text === '綁定 Telegram' || text === '解除 Telegram')
            ? await ports.link?.(
                code
                  ? { ...base, kind: 'confirm', code }
                  : { ...base, kind: text === '綁定 Telegram' ? 'begin' : 'unlink' },
              )
            : undefined
        await reply(
          event.replyToken,
          result?.kind === 'issued' && result.secret
            ? '請在五分鐘內貼至本人 Telegram 機器人私聊，勿轉傳或使用他人的代碼。\n/link ' +
                result.secret
            : result?.kind === 'linked'
              ? '已綁定，尚未切換通知。輸入「改用 Telegram 本人通知」可切換。'
              : result?.kind === 'closed'
                ? '已解除 Telegram 綁定。'
                : '無法綁定，請檢查帳戶、代碼或既有綁定。',
        )
        continue
      }
      const telegram = text === '改用 Telegram 本人通知'
      if (
        telegram ||
        text === '開啟本人通知' ||
        text === '關閉本人通知' ||
        event.type === 'unfollow'
      ) {
        if (!verified) {
          await verify(destination)
          verified = true
        }
        const to = event.source.userId
        const observedAt = event.timestamp
        const enabled = telegram || text === '開啟本人通知'
        const accepted = await ports.preference({
          to,
          destination,
          observedAt,
          enabled,
          ...(telegram && { channel: 'telegram' as const }),
        })
        if (text && typeof event.replyToken === 'string' && event.replyToken)
          await reply(
            event.replyToken,
            accepted
              ? enabled
                ? telegram
                  ? '已改用 Telegram 接收本人打卡結果。'
                  : '已開啟本人打卡結果通知。'
                : '已關閉本人打卡結果通知。'
              : '無法設定本人通知，請先完成註冊並確認帳戶。',
          )
        continue
      }
    }
    if (
      event.mode !== 'active' ||
      !isInputRecord(event.source) ||
      event.source.type !== 'user' ||
      typeof event.replyToken !== 'string' ||
      !event.replyToken
    )
      continue
    const subject = event.source.userId
    const { webhookEventId: eventId, timestamp } = event
    if (
      typeof subject !== 'string' ||
      !/^U[0-9a-f]{32}$/i.test(subject) ||
      typeof eventId !== 'string' ||
      !/^[A-Za-z0-9_-]{1,100}$/.test(eventId) ||
      typeof timestamp !== 'number' ||
      !Number.isSafeInteger(timestamp)
    )
      continue
    const base = { eventId, timestamp }
    let input: RegistrationInput | undefined
    if (
      event.type === 'message' &&
      isInputRecord(event.message) &&
      event.message.type === 'text' &&
      typeof event.message.text === 'string'
    ) {
      const text = event.message.text.trim()
      if (reserved.has(event.message.text)) continue
      if (text === '註冊') input = { ...base, kind: 'start' }
      else if (text === '取消') input = { ...base, kind: 'cancel' }
    } else if (
      event.type === 'postback' &&
      isInputRecord(event.postback) &&
      typeof event.postback.data === 'string'
    ) {
      const match = /^account\.register\.(confirm|cancel):([A-Za-z0-9_-]{1,100})$/.exec(
        event.postback.data,
      )
      if (match)
        input = { ...base, kind: match[1] === 'confirm' ? 'confirm' : 'cancel', draftId: match[2] }
    }
    if (!input) continue
    if (!verified) {
      await verify(destination)
      verified = true
    }
    if (input.kind === 'start') input.displayName = await ports.profileName(subject)
    const result = await ports.register(subject, input)
    if (!result) continue
    if (typeof result === 'object') {
      const { displayName, username, draftId } = result
      const title = '確認你的帳戶'
      const description =
        '已帶入 LINE 名稱。公開網址為 /' + username + '，不含 LINE 使用者 ID。請在 10 分鐘內確認。'
      await reply(event.replyToken, title + '\n' + description, {
        step: 'confirm',
        title,
        description,
        displayName,
        username,
        confirmData: 'account.register.confirm:' + draftId,
        cancelData: 'account.register.cancel:' + draftId,
      })
    } else {
      const [step, title, description] = replies[result]
      await reply(event.replyToken, title + '\n' + description, { step, title, description })
    }
  }
}

// Only called after signature verification and real Bot mention filtering.
export function registrationGuide(ports: {
  verify: (destination: string) => Promise<void>
  registered: (id: string) => Promise<boolean>
  trial: (destination: string, event: Record<string, unknown>) => boolean
  prompt: (token: string, group: boolean) => Promise<void>
}) {
  let verified: string | undefined
  return async (destination: string, event: Record<string, unknown>) => {
    const { source, message, replyToken, timestamp, webhookEventId } = event
    if (
      event.type !== 'message' ||
      event.mode !== 'active' ||
      !isInputRecord(source) ||
      !isInputRecord(message) ||
      (message.type === 'text'
        ? typeof message.text !== 'string'
        : source.type !== 'user' ||
          typeof message.type !== 'string' ||
          !['sticker', 'image', 'audio', 'video', 'file', 'location'].includes(message.type)) ||
      typeof replyToken !== 'string' ||
      !replyToken ||
      typeof webhookEventId !== 'string' ||
      !webhookEventId ||
      !Number.isSafeInteger(timestamp)
    )
      return false
    const group = source.type === 'group'
    if (
      group
        ? event.addressedToBot !== true ||
          typeof source.groupId !== 'string' ||
          !/^C[0-9a-f]{32}$/i.test(source.groupId)
        : source.type !== 'user'
    )
      return false
    const text =
      message.type === 'text' && typeof message.text === 'string' ? message.text.trim() : ''
    if (!group && (text === '註冊' || text === '取消' || ports.trial(destination, event)))
      return false
    if (verified !== destination) {
      await ports.verify(destination)
      verified = destination
    }
    const id = source.userId
    if (typeof id !== 'string' || !/^U[0-9a-f]{32}$/i.test(id)) {
      if (!group) return false
    } else if (!(group && text === '註冊') && (await ports.registered(id))) return false
    await ports.prompt(replyToken, group)
    return true
  }
}

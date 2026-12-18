import { isInputRecord } from '../../../core/operation/record.ts'
import type { WebhookBatch } from './payload.ts'

const replies = {
  created: ['done', '帳號已註冊', '現在可以開啟工作區。若從瀏覽器開始，請回到原分頁繼續。'],
  name: [
    'name',
    '想讓夥伴怎麼稱呼你？',
    '請直接回覆顯示名稱，例如「小安」。可用中文，限 1–50 字。請在 10 分鐘內完成兩步。',
  ],
  username: [
    'username',
    '設定你的公開 ID',
    '請回覆 1–39 個英文字母或數字，例如 an-chen。中間可用單一連字號。這是工作區 ID，請勿填寫 LINE ID 或電話。送出即完成註冊。',
  ],
  invalidName: ['name', '再試一個顯示名稱', '請用單行文字回覆 1–50 字，例如「小安」。'],
  invalidUsername: [
    'username',
    '這個公開 ID 無法使用',
    '請避開保留字，使用 1–39 個英文字母或數字。連字號不能連續或放在頭尾，例如 an-chen。',
  ],
  taken: [
    'username',
    '這個公開 ID 已有人使用',
    '顯示名稱已保留。試著加入數字，例如 an-chen28，直接回覆新的 ID 即可。',
  ],
  cancelled: ['restart', '已取消註冊', '這次沒有建立帳號。準備好時，可以從第一步重新開始。'],
  expired: ['restart', '這次註冊已逾時', '為了保護你的資料，請重新開始，並在 10 分鐘內完成。'],
  registered: ['done', '你已經有工作區帳號', '此 LINE 已有帳戶，直接開啟工作區即可。'],
  conflict: [
    'conflict',
    '需要確認帳戶綁定',
    '請先確認你使用的是原本的 LINE 帳號。若仍無法登入，請聯絡客服，請勿傳送密碼或驗證碼。',
  ],
} as const
export type RegistrationCard = {
  step: (typeof replies)[keyof typeof replies][0]
  title: string
  description: string
}
export type RegistrationReply = (
  token: string,
  text: string,
  card?: RegistrationCard,
) => Promise<void>

// Old confirmation buttons must never bypass username selection.
export function lineAccountRegistration() {
  return [
    {
      inlineReply: true as const,
      postback: 'account.register',
      conversations: ['user'] as const,
      publicReply: '請輸入「註冊」。',
      privatePostback() {
        return Promise.resolve('請輸入「註冊」。')
      },
    },
  ]
}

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
    register: (
      subject: string,
      input: { eventId: string; timestamp: number; text: string },
    ) => Promise<keyof typeof replies | undefined>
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
      event.type !== 'message' ||
      !isInputRecord(event.source) ||
      event.source.type !== 'user' ||
      !isInputRecord(event.message) ||
      event.message.type !== 'text' ||
      typeof event.message.text !== 'string' ||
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
      !eventId ||
      typeof timestamp !== 'number'
    )
      continue
    const text = event.message.text.trim()
    if (reserved.has(event.message.text) || text === '申請開通' || text === '查詢進度') continue
    if (text === '註冊' && !verified) {
      await verify(destination)
      verified = true
    }
    const result = await ports.register(subject, { eventId, timestamp, text })
    if (result) {
      const [step, title, description] = replies[result]
      await reply(event.replyToken, title + '\n' + description, { step, title, description })
    }
  }
}

import { isInputRecord as object } from '../../../core/operation/record.ts'
import type { WebhookBatch } from './payload.ts'

const replies = {
  created: '你的帳號已註冊，可以開啟 MINI App。',
  name: '請輸入顯示名稱（1–50 字）。10 分鐘內完成，或輸入「取消」。',
  username: '請輸入公開 ID（Username）。限 1–39 個英文字母、數字或單一連字號，送出即完成註冊。',
  invalidName: '請重新輸入 1–50 字的單行顯示名稱。',
  invalidUsername: 'ID 格式錯誤或為保留字。請用英數字，連字號不能連續或放在頭尾，最多 39 字。',
  taken: '這個 ID 已有人使用，請輸入其他 ID。',
  cancelled: '已取消註冊。',
  expired: '註冊已逾時，請重新輸入「註冊」。',
  registered: '已有帳戶，請開啟 MINI App。若無法登入，請聯絡客服。',
  conflict: '帳戶綁定衝突，請聯絡客服。',
}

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
  reply: (token: string, text: string) => Promise<void>,
  verify: (destination: string) => Promise<void>,
  ports: {
    syncMenu: (subject: string) => Promise<void>
    preference: (input: {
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
  const followed = new Set<string>()
  for (const event of batch.events) {
    if (
      event.mode === 'active' &&
      object(event.source) &&
      event.source.type === 'user' &&
      typeof event.source.userId === 'string' &&
      /^U[0-9a-f]{32}$/i.test(event.source.userId) &&
      typeof event.timestamp === 'number' &&
      Number.isSafeInteger(event.timestamp)
    ) {
      const text =
        event.type === 'message' &&
        object(event.message) &&
        event.message.type === 'text' &&
        typeof event.message.text === 'string'
          ? event.message.text.trim()
          : undefined
      if (
        event.type === 'follow' &&
        typeof event.webhookEventId === 'string' &&
        event.webhookEventId &&
        event.timestamp >= 0
      ) {
        if (followed.has(event.webhookEventId)) continue
        followed.add(event.webhookEventId)
        if (!verified) {
          await verify(destination)
          verified = true
        }
        await ports.syncMenu(event.source.userId)
        continue
      }
      if (text === '開啟本人通知' || text === '關閉本人通知' || event.type === 'unfollow') {
        if (!verified) {
          await verify(destination)
          verified = true
        }
        const to = event.source.userId
        const observedAt = event.timestamp
        const enabled = text === '開啟本人通知'
        const accepted = await ports.preference({ to, destination, observedAt, enabled })
        if (text && typeof event.replyToken === 'string' && event.replyToken)
          await reply(
            event.replyToken,
            accepted
              ? enabled
                ? '已開啟本人打卡結果通知。'
                : '已關閉本人打卡結果通知。'
              : '無法設定本人通知，請先完成註冊並確認帳戶。',
          )
        continue
      }
    }
    if (
      event.mode !== 'active' ||
      event.type !== 'message' ||
      !object(event.source) ||
      event.source.type !== 'user' ||
      !object(event.message) ||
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
    if (text === '選單說明') {
      await reply(
        event.replyToken,
        '點「開始註冊」後依序輸入顯示名稱及公開 ID。收到邀請時請開啟原連結，或從「接受邀請」查看通知。已註冊但選單未更新時，請輸入「註冊」重新同步。',
      )
      continue
    }
    if (text === '註冊' && !verified) {
      await verify(destination)
      verified = true
    }
    const result = await ports.register(subject, { eventId, timestamp, text })
    if (!result) continue
    try {
      await reply(event.replyToken, replies[result])
    } finally {
      // An expired reply token must not prevent reconciliation after a committed registration.
      if (result === 'created' || result === 'registered') await ports.syncMenu(subject)
    }
  }
}

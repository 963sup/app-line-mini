import { randomUUID } from 'node:crypto'
import { registerLine } from '../../../contexts/account/contracts/application.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/index.server.ts'
import { ensureFirebaseUser } from '../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import {
  lineRegistrationStore,
  recordPrivateLinePreference,
} from '../../../infrastructure/persistence/account/firestore/line-identity.server.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/config.server.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import { verifyRuntimeBotDestination } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import { object } from '../../../infrastructure/integrations/line/messaging/webhook/payload.ts'
import type { WebhookBatch } from '../../../infrastructure/integrations/line/messaging/webhook/payload.ts'

const replies = {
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
export function lineAccountRegistration(): Array<ChatEntry> {
  return [
    {
      inlineReply: true,
      postback: 'account.register',
      conversations: ['user'],
      publicReply: '請輸入「註冊」。',
      privatePostback() {
        return Promise.resolve('請輸入「註冊」。')
      },
    },
  ]
}

export async function handleRegistration(
  batch: WebhookBatch,
  reserved: ReadonlySet<string>,
  reply: (token: string, text: string) => Promise<void>,
  verify = verifyRuntimeBotDestination,
  now = Date.now,
) {
  const { destination } = batch
  let verified = false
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
      if (text === '開啟本人通知' || text === '關閉本人通知' || event.type === 'unfollow') {
        if (!verified) {
          await verify(destination)
          verified = true
        }
        const to = event.source.userId
        const observedAt = event.timestamp
        const actor = await principalForLineAccount(to)
        const enabled = text === '開啟本人通知'
        const accepted =
          actor &&
          (await firestoreUnitOfWork().run((scope) =>
            recordPrivateLinePreference(scope, actor.subject, {
              to,
              destination,
              observedAt,
              enabled,
            }),
          ))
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
    if (text === '註冊' && !verified) {
      await verify(destination)
      verified = true
    }
    const candidate = 'line-' + randomUUID()
    const channelId = loginChannelId()
    const result = await firestoreUnitOfWork().run((scope) =>
      registerLine(
        lineRegistrationStore(scope, channelId, destination, subject),
        { eventId, timestamp, text },
        candidate,
        now(),
      ),
    )
    if (!result) continue
    if (typeof result === 'string') await reply(event.replyToken, replies[result])
    else {
      await ensureFirebaseUser(result.uid)
      await reply(event.replyToken, '你的帳號已註冊，可以開啟 MINI App。')
    }
  }
}

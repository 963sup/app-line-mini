import { HTTPFetchError } from '@line/bot-sdk'
import type { Firestore } from 'firebase-admin/firestore'
import type { NotificationSession, serviceMessages } from './service-message.server.ts'

export function notificationSessions(db: Firestore) {
  const sessions = db.collection('lineNotificationSessions')
  function state(session: NotificationSession, now: number) {
    const ready = session.expiresIn > 0 && session.remainingCount > 0
    return {
      token: ready ? session.notificationToken : null,
      expires: now + session.expiresIn * 1000,
      remaining: session.remainingCount,
      state: ready ? 'ready' : 'finished',
    }
  }
  return {
    save(subject: string, session: NotificationSession, now: number) {
      return sessions.doc(session.sessionId).create({ subject, ...state(session, now) })
    },
    async claim(subject: string, id: string, now: number) {
      const reference = sessions.doc(id)
      const row = await reference.get()
      if (!row.updateTime || row.get('subject') !== subject || row.get('state') !== 'ready' || row.get('expires') <= now || row.get('remaining') <= 0) return undefined
      try {
        await reference.update({ state: 'sending' }, { lastUpdateTime: row.updateTime })
      } catch (error) {
        if ((error as { code?: number }).code === 9) return undefined
        throw error
      }
      return String(row.get('token'))
    },
    finish(id: string, session: NotificationSession, now: number) {
      const reference = sessions.doc(id)
      return db.runTransaction(async (transaction) => {
        if ((await transaction.get(reference)).get('state') === 'sending') transaction.update(reference, state(session, now))
      })
    },
    failed(id: string, rejected: boolean) {
      const reference = sessions.doc(id)
      return db.runTransaction(async (transaction) => {
        if ((await transaction.get(reference)).get('state') === 'sending') transaction.update(reference, rejected ? { state: 'ready' } : { state: 'uncertain', token: null })
      })
    },
  }
}

type Store = ReturnType<typeof notificationSessions>

export function managedNotifications(api: ReturnType<typeof serviceMessages>, sessions: Store,
  baseURL = 'https://api.line.me') {
  function receipt(session: NotificationSession) {
    return { sessionId: session.sessionId, remainingCount: session.remainingCount, expiresIn: session.expiresIn }
  }
  return {
    async startSession(subject: string, liffAccessToken: string) {
      const info = await fetch(baseURL + '/oauth2/v2.1/userinfo', {
        headers: { Authorization: 'Bearer ' + liffAccessToken }, redirect: 'error', signal: AbortSignal.timeout(5000),
      })
      if (!info.ok) throw new Error(`LINE userinfo HTTP ${info.status}`)
      if ((await info.json())?.sub !== subject) throw new Error('服務通知憑證與操作者不符')
      const session = await api.issueNotificationToken(liffAccessToken)
      await sessions.save(subject, session, Date.now())
      return receipt(session)
    },
    async notifySession(subject: string, sessionId: string, templateName: string, params: Record<string, string>) {
      const token = await sessions.claim(subject, sessionId, Date.now())
      if (!token) throw new Error('服務通知 session 不可用')
      try {
        const result = await api.sendServiceMessage(token, templateName, params)
        if (result.sessionId !== sessionId) throw new Error('服務通知 session 回應不符')
        await sessions.finish(sessionId, result, Date.now())
        return receipt(result)
      } catch (error) {
        await sessions.failed(sessionId, error instanceof HTTPFetchError && [400, 401, 403, 429].includes(error.status))
        throw error
      }
    },
  }
}

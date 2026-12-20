import { runFirestoreTransaction } from '../../integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { NotificationSession } from '../../integrations/line/mini-app/service-message/line-client.server.ts'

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
      if (
        !row.updateTime ||
        row.get('subject') !== subject ||
        row.get('state') !== 'ready' ||
        row.get('expires') <= now ||
        row.get('remaining') <= 0
      )
        return undefined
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
      return runFirestoreTransaction(db, async (transaction) => {
        if ((await transaction.get(reference)).get('state') === 'sending')
          transaction.update(reference, state(session, now))
      })
    },
    failed(id: string, rejected: boolean) {
      const reference = sessions.doc(id)
      return runFirestoreTransaction(db, async (transaction) => {
        if ((await transaction.get(reference)).get('state') === 'sending')
          transaction.update(
            reference,
            rejected ? { state: 'ready' } : { state: 'uncertain', token: null },
          )
      })
    },
  }
}

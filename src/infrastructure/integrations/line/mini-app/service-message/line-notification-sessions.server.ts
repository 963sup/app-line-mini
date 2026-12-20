import { userInfoSubject } from '../../login/line-profile.server.ts'
import type { NotificationSession, serviceMessages } from './line-client.server.ts'

interface Store {
  save: (subject: string, session: NotificationSession, now: number) => Promise<unknown>
  claim: (subject: string, id: string, now: number) => Promise<string | undefined>
  finish: (id: string, session: NotificationSession, now: number) => Promise<void>
  failed: (id: string, rejected: boolean) => Promise<void>
}

export function managedNotifications(api: ReturnType<typeof serviceMessages>, sessions: Store) {
  function receipt(session: NotificationSession) {
    return {
      sessionId: session.sessionId,
      remainingCount: session.remainingCount,
      expiresIn: session.expiresIn,
    }
  }
  return {
    async startSession(subject: string, liffAccessToken: string) {
      if ((await userInfoSubject(liffAccessToken)) !== subject)
        throw new Error('服務通知憑證與操作者不符')
      const session = await api.issueNotificationToken(liffAccessToken)
      await sessions.save(subject, session, Date.now())
      return receipt(session)
    },
    async notifySession(
      subject: string,
      sessionId: string,
      templateName: string,
      params: Record<string, string>,
    ) {
      const token = await sessions.claim(subject, sessionId, Date.now())
      if (!token) throw new Error('服務通知 session 不可用')
      try {
        const result = await api.sendServiceMessage(token, templateName, params)
        if (result.sessionId !== sessionId) throw new Error('服務通知 session 回應不符')
        await sessions.finish(sessionId, result, Date.now())
        return receipt(result)
      } catch (error) {
        await sessions.failed(
          sessionId,
          typeof error === 'number' && [400, 401, 403, 429].includes(error),
        )
        throw error
      }
    },
  }
}

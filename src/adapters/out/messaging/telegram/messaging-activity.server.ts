import { dispatchIfCurrent } from '../messaging-dispatch.adapter.ts'

type Attempt = {
  key: string
  repositoryId: string
  eventId: string
  observedAt: number
  to: string
  bot: string
  sendBefore: number
  action: 'activity.checked-in' | 'activity.checked-out'
}
export async function deliverTelegramActivity(ports: {
  claim: () => Promise<Attempt | null | undefined>
  settle: (key: string, state: 'accepted' | 'stopped') => Promise<void>
  authorize: (attempt: Attempt) => Promise<boolean>
  bot: string
  send: (id: string, text: string) => Promise<unknown>
  clock: () => number
}) {
  const job = await ports.claim()
  if (job === undefined) return false
  if (!job) return true
  try {
    const authorized =
      ports.bot === job.bot && ports.clock() < job.sendBefore && (await ports.authorize(job))
    const outcome = await dispatchIfCurrent(
      {
        kind: 'notification',
        reserved: true,
        authorized,
        clock: ports.clock,
        sendBefore: job.sendBefore,
      },
      () =>
        ports.send(
          job.to,
          job.action === 'activity.checked-in'
            ? '簽到成功 / Check-in confirmed'
            : '簽退成功 / Check-out confirmed',
        ),
    )
    await ports.settle(job.key, outcome)
  } catch {
    console.warn('Telegram activity delivery unconfirmed')
  }
  return true
}

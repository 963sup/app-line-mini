import type { IssueClosed, RepositoryEvent } from '../../../contracts/index.ts'
import { pulseWindow, summarizePulse } from '../../../domain/pulse/pulse.ts'
import { listRepositoryParticipants } from '../repository/list-participants.ts'

/** Use current repository access before loading events, and limit check-in/out disclosure to its owner scope. */
export async function readPulse(
  subject: string,
  days: 7 | 30,
  now: number,
  access:
    { canRead: boolean; ownerId: string; organizationMember: boolean; owner: boolean } | undefined,
  readEvents: (from: number, until: number) => Promise<RepositoryEvent[]>,
) {
  if (!access?.canRead) return { status: 'not-found' } as const
  const { from, until } = pulseWindow(days, now)
  const activities = await readEvents(from, until)
  const closures = activities.filter((event): event is IssueClosed => event.type === 'issue.closed')
  const participants = listRepositoryParticipants(
    activities,
    (ownerId, actorId) =>
      ownerId === access.ownerId &&
      access.organizationMember &&
      (actorId === subject || access.owner),
  )
  return {
    status: 'ok',
    pulse: { from, until, ...summarizePulse(closures, from, until), participants },
  } as const
}

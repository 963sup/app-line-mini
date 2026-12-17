import { canViewOrganizationParticipation } from '../../../../resource/contracts/index.ts'
import type { IssueClosed } from '../../../domain/issue/issue.ts'
import type { RepositoryEvent } from '../../../contracts/index.ts'
import { pulseWindow, summarizePulse } from '../../../domain/pulse/pulse.ts'
import { listRepositoryParticipants } from '../repository/list-participants.ts'

/** Use current repository access before loading events, and limit check-in/out disclosure to its owner scope. */
export async function readPulse(
  subject: string,
  days: 7 | 30,
  now: number,
  access:
    | { canRead: boolean; ownerId: string; organizationMember: boolean; owner: boolean }
    | undefined,
  readEvents: (from: number, until: number) => Promise<Array<RepositoryEvent>>,
) {
  if (!access?.canRead) return { status: 'not-found' } as const
  const { from, until } = pulseWindow(days, now)
  const activities = await readEvents(from, until)
  const opened = activities
    .flatMap((event) =>
      event.type === 'issue.created' &&
      event.resourceKind === 'issue' &&
      event.occurredAt >= from &&
      event.occurredAt < until
        ? [{ number: event.number, at: event.occurredAt }]
        : [],
    )
    .sort((a, b) => b.at - a.at || b.number - a.number)
  const closures = activities.filter((event): event is IssueClosed => event.type === 'issue.closed')
  const participants = listRepositoryParticipants(activities, (ownerId, actorId) =>
    canViewOrganizationParticipation(subject, ownerId, actorId, access),
  )
  return {
    status: 'ok',
    pulse: {
      from,
      until,
      opened,
      activeIssues: new Set([
        ...opened.map((e) => e.number),
        ...closures
          .filter((e) => e.occurredAt >= from && e.occurredAt < until)
          .map((e) => e.number),
      ]).size,
      ...summarizePulse(closures, from, until),
      participants,
    },
  } as const
}

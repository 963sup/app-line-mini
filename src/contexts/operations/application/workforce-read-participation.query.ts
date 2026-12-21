import { readWorkingTime } from './workforce-working-time.query.ts'
import type { Access, ActivityInput, CheckInSession } from '../contracts/workforce-public.api.ts'
import type { ParticipationQuery } from '../ports/outbound/workforce-participation.out-port.ts'
import { activeParticipation } from './workforce-active-participation.query.ts'

const calendarDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export async function readParticipation(
  source: ParticipationQuery,
  subject: string,
  input: Extract<ActivityInput, { action: 'list' | 'participation' }>,
  access: Access,
) {
  const member = access.canManage ? input.member : subject
  const filter = { member, from: input.from, until: input.until }
  if (input.action === 'participation') {
    const records = await source.observations(filter)
    const participants = new Set<string>()
    const calendar: Record<string, number> = {}
    for (const record of records) {
      const currentSubject = record.subject
      if (typeof currentSubject === 'string' && currentSubject) participants.add(currentSubject)
      const day = calendarDate.format(record.checkedInAt)
      calendar[day] = (calendar[day] ?? 0) + 1
    }
    return { status: 'ok', participants: [...participants].sort(), calendar } as const
  }

  const active = await activeParticipation(source, subject, input, access)
  if (active === undefined) return { status: 'conflict' } as const
  // A receipt link resolves only the viewer's own session, even for an Owner.
  const rows: Array<CheckInSession> = []
  if (input.sessionId) {
    if (!/^[a-f0-9]{64}$/.test(input.sessionId)) return { status: 'forbidden' } as const

    const row = await source.session(input, input.sessionId)
    if (
      row &&
      row.id === input.sessionId &&
      row.subject === subject &&
      (!member || member === subject) &&
      (input.from === undefined || row.checkedInAt >= input.from) &&
      (input.until === undefined || row.checkedInAt < input.until)
    )
      rows.push(row)
  } else {
    rows.push(...(await source.list(filter, 50)))
  }
  const receipt = input.sessionId ? rows[0] : undefined
  const workingTime =
    receipt &&
    receipt.checkedOutAt !== undefined &&
    receipt.ownerGeneration === access.ownerGeneration &&
    input.ownerId !== subject &&
    source.evidence
      ? await readWorkingTime(receipt, await source.evidence())
      : undefined
  return {
    ...(workingTime && { workingTime }),
    status: 'ok',
    archived: access.archived,
    ownerGeneration: access.ownerGeneration,
    canManage: access.canManage,
    current: active?.here ? active.session : null,
    activeElsewhere: Boolean(active && !active.here),
    sessions: rows,
  } as const
}

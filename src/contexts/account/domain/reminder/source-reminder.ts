import { calendarDayTimestamp } from '../../../../core/time/calendar-day.ts'

/** A personal deadline subscription references the owning resource, not a copied task or date. */
export type SourceReminderTarget =
  | { kind: 'milestone'; repositoryId: string; milestoneId: string }
  | { kind: 'project-date'; projectId: string; itemId: string; fieldId: string }

export type ReminderSource = {
  identity: string
  ownerId: string
  title: string
  dueOn: string
  number: number
}

type ReminderDelivery = { dueOn: string; deliveredAt: number; read: boolean }
export type SourceReminder = {
  recipientId: string
  target: SourceReminderTarget
  identity: string
  version: number
  enabled: boolean
  nextAt: number | null
  delivery: ReminderDelivery | null
}

export function reminderTargetParts(target: SourceReminderTarget): Array<string> {
  return target.kind === 'milestone'
    ? [target.kind, target.repositoryId, target.milestoneId]
    : [target.kind, target.projectId, target.itemId, target.fieldId]
}

export function currentDelivery(record: SourceReminder, source: ReminderSource) {
  return record.enabled &&
    record.identity === source.identity &&
    record.delivery?.dueOn === source.dueOn
    ? record.delivery
    : null
}

/** Use a reauthorized source in this transaction. Deadlines and the next check use UTC midnight. */
export function advanceSourceReminder(
  record: SourceReminder,
  source: ReminderSource | undefined,
  now: number,
): SourceReminder {
  if (!record.enabled || record.nextAt === null || record.nextAt > now) return record
  if (!source || source.identity !== record.identity)
    return { ...record, enabled: false, nextAt: null, delivery: null, version: record.version + 1 }
  const deadline = calendarDayTimestamp(source.dueOn)
  const due = deadline !== undefined && deadline <= now
  const delivery = currentDelivery(record, source)
  return {
    ...record,
    nextAt: (Math.floor(now / 86_400_000) + 1) * 86_400_000,
    delivery: due ? (delivery ?? { dueOn: source.dueOn, deliveredAt: now, read: false }) : null,
  }
}

export type SourceReminderInput =
  | { subject: string; action: 'list' }
  | { subject: string; action: 'read'; target: SourceReminderTarget }
  | {
      subject: string
      action: 'subscribe'
      target: SourceReminderTarget
      version: number
      identity: string
      dueOn: string
    }
  | { subject: string; action: 'cancel'; target: SourceReminderTarget; version: number }
  | {
      subject: string
      action: 'mark'
      target: SourceReminderTarget
      version: number
      deliveredAt: number
      dueOn: string
    }
export type SourceReminderView = {
  target: SourceReminderTarget
  source: ReminderSource
  version: number
  enabled: boolean
  delivery: ReminderDelivery | null
}

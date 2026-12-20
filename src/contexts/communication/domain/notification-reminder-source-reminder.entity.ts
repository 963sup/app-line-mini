import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import {
  calendarDayTimestamp,
  nextUtcHourOfDay,
} from '../../../core/time/time-calendar-day.core.ts'

/** A personal deadline subscription references the owning resource, not a copied task or date. */
export type SourceReminderTarget =
  | Readonly<{ kind: 'milestone'; repositoryId: string; milestoneId: string }>
  | Readonly<{ kind: 'project-date'; projectId: string; itemId: string; fieldId: string }>

export type ReminderSource = Readonly<{
  identity: string
  ownerId: string
  title: string
  dueOn: string
  number: number
}>

type ReminderDelivery = { dueOn: string; deliveredAt: number; read: boolean }
export type SourceReminder = Readonly<{
  recipientId: string
  target: SourceReminderTarget
  identity: string
  version: number
  enabled: boolean
  nextAt: number | null
  delivery: ReminderDelivery | null
}>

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

export function isReminderDue(record: SourceReminder, now: number) {
  return record.enabled && record.nextAt !== null && record.nextAt <= now
}

/** Use a reauthorized source in this transaction. Deadlines and the next check use UTC midnight. */
export function advanceSourceReminder(
  record: SourceReminder,
  source: ReminderSource | undefined,
  now: number,
): SourceReminder {
  if (!isReminderDue(record, now)) return record
  if (!source || source.identity !== record.identity) {
    // Loss of access must still stop delivery when the subscription version is exhausted.
    const version = canAdvanceVersion(record.version) ? record.version + 1 : record.version
    return { ...record, enabled: false, nextAt: null, delivery: null, version }
  }
  const deadline = calendarDayTimestamp(source.dueOn)
  const due = deadline !== undefined && deadline <= now
  const delivery = currentDelivery(record, source)
  return {
    ...record,
    nextAt: nextUtcHourOfDay(now, 0),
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
export type SourceReminderView = Readonly<{
  target: SourceReminderTarget
  source: ReminderSource
  version: number
  enabled: boolean
  delivery: ReminderDelivery | null
}>

import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import {
  advanceSourceReminder,
  currentDelivery,
  isReminderDue,
} from '../domain/notification-reminder-source-reminder.entity.ts'
import type {
  ReminderSource,
  SourceReminder,
  SourceReminderInput,
  SourceReminderTarget,
  SourceReminderView,
} from '../domain/notification-reminder-source-reminder.entity.ts'

export type SourceReminderPort = {
  read: (subject: string, target: SourceReminderTarget) => Promise<SourceReminder | undefined>
  list: (subject: string) => Promise<Array<SourceReminder>>
  save: (record: SourceReminder) => void
}
type Resolve = (
  subject: string,
  target: SourceReminderTarget,
) => Promise<ReminderSource | undefined>
const success = (rows: Array<SourceReminderView>) => ({ status: 'ok' as const, rows })
const conflict = () => ({ status: 'conflict' as const })
function view(
  target: SourceReminderTarget,
  source: ReminderSource,
  record?: SourceReminder,
): SourceReminderView {
  return {
    target,
    source,
    version: record?.version ?? 0,
    enabled: !!record?.enabled && record.identity === source.identity,
    delivery: record ? currentDelivery(record, source) : null,
  }
}

/** All reads, source eligibility checks and writes share one transaction attempt. */
export async function manageSourceReminder(
  input: SourceReminderInput,
  store: SourceReminderPort,
  resolve: Resolve,
  now: number,
) {
  const { subject } = input
  if (input.action === 'list') {
    const records = await store.list(subject)
    const rows = await Promise.all(
      records.map(async (record) => {
        const source = await resolve(subject, record.target)
        return source && source.identity === record.identity
          ? view(record.target, source, record)
          : undefined
      }),
    )
    return success(rows.filter((row) => row !== undefined))
  }
  const { target } = input
  const record = await store.read(subject, target)
  if (input.action === 'cancel') {
    if (!record || record.version !== input.version) return conflict()
    if (record.enabled && !canAdvanceVersion(record.version)) return conflict()
    if (record.enabled)
      store.save({
        ...record,
        enabled: false,
        nextAt: null,
        delivery: null,
        version: record.version + 1,
      })
    return success([])
  }
  const source = await resolve(subject, target)
  if (!source) return { status: 'not-found' as const }
  const current = view(target, source, record)
  if (input.action === 'read') return success([current])
  if (input.version !== current.version) return conflict()
  if (input.action === 'subscribe') {
    if (input.identity !== source.identity || input.dueOn !== source.dueOn) return conflict()
    if (current.enabled) return success([current])
    if (!canAdvanceVersion(current.version)) return conflict()
    if ((await store.list(subject)).length >= 100 && !record?.enabled) return conflict()
    const next: SourceReminder = {
      recipientId: subject,
      target,
      identity: source.identity,
      version: current.version + 1,
      enabled: true,
      nextAt: now,
      delivery: null,
    }
    store.save(next)
    return success([view(target, source, next)])
  }
  if (
    !record ||
    !current.delivery ||
    current.delivery.deliveredAt !== input.deliveredAt ||
    current.delivery.dueOn !== input.dueOn
  )
    return conflict()
  if (current.delivery.read) return success([current])
  const next = { ...record, delivery: { ...current.delivery, read: true } }
  store.save(next)
  return success([view(target, source, next)])
}

type DeadlineSources = {
  milestone: (
    scope: TransactionScope,
    subject: string,
    repositoryId: string,
    milestoneId: string,
  ) => Promise<ReminderSource | undefined>
  projectDate: (
    scope: TransactionScope,
    subject: string,
    projectId: string,
    itemId: string,
    fieldId: string,
  ) => Promise<ReminderSource | undefined>
}

export function reminderResolver(scope: TransactionScope, sources: DeadlineSources): Resolve {
  return (subject, target) =>
    target.kind === 'milestone'
      ? sources.milestone(scope, subject, target.repositoryId, target.milestoneId)
      : sources.projectDate(scope, subject, target.projectId, target.itemId, target.fieldId)
}

/** An in-app receipt is actual delivery. Reauthorize each recipient inside the retryable attempt. */
export async function deliverDueSourceReminders(
  now: number,
  ports: {
    due: (now: number) => Promise<Array<string>>
    work: UnitOfWork
    store: (scope: TransactionScope) => {
      readById: (id: string) => Promise<SourceReminder | undefined>
      save: SourceReminderPort['save']
    }
    sources: DeadlineSources
    report: (error: unknown) => void
  },
) {
  const ids = await ports.due(now)
  let failed = 0
  // Bound native work; retries of the same due batch retain the existing receipt.
  for (const id of ids) {
    try {
      await ports.work.run(async (scope) => {
        const store = ports.store(scope)
        const record = await store.readById(id)
        if (!record || !isReminderDue(record, now)) return
        const source = await reminderResolver(scope, ports.sources)(
          record.recipientId,
          record.target,
        )
        const next = advanceSourceReminder(record, source, now)
        if (next !== record) store.save(next)
      })
    } catch (error) {
      ports.report(error)
      failed++
    }
  }
  return failed
}

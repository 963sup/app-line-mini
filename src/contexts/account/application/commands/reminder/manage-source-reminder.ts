import { canAdvanceVersion } from '../../../../../core/resource/version.ts'
import { currentDelivery } from '../../../domain/reminder/source-reminder.ts'
import type {
  ReminderSource,
  SourceReminder,
  SourceReminderInput,
  SourceReminderTarget,
  SourceReminderView,
} from '../../../domain/reminder/source-reminder.ts'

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

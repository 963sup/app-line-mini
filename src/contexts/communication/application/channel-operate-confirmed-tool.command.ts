import type { FixedFileReference } from '../../operations/contracts/resource-public.api.ts'
import type {
  CalendarCommand,
  CalendarEntry,
} from '../domain/channel-confirmed-item-calendar-entry.entity.ts'
import type { Conversation } from '../domain/channel-conversation.aggregate.ts'
import type {
  ConfirmedToolLocation,
  ConfirmedToolSource,
  Tool,
} from '../domain/channel-confirmed-item-confirmed-tools.service.ts'

/** A source-confirmed item mutation; preparation and destination translation accept the same intent. */
export type ConfirmedToolChange =
  | { action: 'adopt' | 'complete' | 'cancel' | 'withdraw' }
  | { action: 'change-date'; date: string | null; expectedDate: string | null }
  | { action: 'submit'; evidence: FixedFileReference }
type ToolCommand = { action: 'read' } | ConfirmedToolChange

type Failure = { status: 'not-found' | 'forbidden' | 'invalid' | 'conflict' | 'inactive' }
type ToolResult =
  | Failure
  | { status: 'ok'; item?: Tool['item']; completedAt?: number; expense?: Tool['expense'] }
type Access = { canManage: boolean; archived: boolean; subject: string }
type Repository = {
  ownerId: string
  ownerGeneration: number
  archived: boolean
  ownerAccess?: { canManage: boolean }
}
type TaskFacts = {
  id: string
  title: string
  dueOn?: string | null
  assigneeLabel?: string | null
  completedAt?: number
}
type TaskCommand =
  | { action: 'read' }
  | { action: 'adopt'; task: TaskFacts }
  | { action: 'set-due-date'; task: TaskFacts; date: string | null; expectedDate: string | null }
  | { action: 'complete'; confirmed: TaskFacts; now: number }
type ExpenseCommand =
  | { action: 'read' | 'adopt' }
  | Extract<ConfirmedToolChange, { action: 'submit' }>
type AnnouncementFacts = { id: string; title: string; sourceSubject: string }

/**
 * Conversation translates confirmed evidence into destination-owned actions and
 * projects their current results. The injected ports share the caller's transaction;
 * each destination remains the authority for permission and state transition.
 */
export function operateConfirmedTool(
  subject: string,
  record: Conversation,
  sourceRepository: Repository | undefined | (() => Promise<Repository | undefined>),
  ports: {
    sourceId: (source: ConfirmedToolSource) => string
    now: () => number
    task: (
      command: TaskCommand,
      access: Access,
      location: ConfirmedToolLocation,
    ) => Promise<Failure | { status: 'ok'; record: TaskFacts }>
    calendar: (
      command: CalendarCommand,
      access: Access,
      location: ConfirmedToolLocation,
    ) => Promise<Failure | { status: 'ok'; record: CalendarEntry }>
    expense: (
      command: ExpenseCommand,
      facts: AnnouncementFacts & { amount: string; currency: string; state: 'awaiting-evidence' },
      location: ConfirmedToolLocation,
      repository: Repository,
    ) => Promise<
      | Failure
      | {
          status: 'ok'
          record: {
            title: string
            amount: string
            currency: string
            state: NonNullable<Tool['expense']>['state']
          }
          claimId: string
        }
    >
    announcement: (
      command: { action: 'read' | 'adopt' } | { action: 'withdraw'; now: number },
      facts: AnnouncementFacts,
      access: Access,
      location: ConfirmedToolLocation,
    ) => Promise<Failure | { status: 'ok'; record: { title: string; withdrawnAt?: number } }>
  },
) {
  const repositoryId = record.policy.resource.id
  let repositoryRead: Promise<Repository | undefined> | undefined
  return async (row: Tool, command: ToolCommand): Promise<ToolResult> => {
    const { item } = row
    const { action } = command
    if (item.kind === 'attachment') return { status: 'ok' } as const
    const repository =
      typeof sourceRepository === 'function'
        ? await (repositoryRead ??= sourceRepository())
        : sourceRepository
    if (!repository || record.policy.subject !== subject) return { status: 'forbidden' } as const
    const { ownerId, ownerGeneration, archived, ownerAccess } = repository
    const source = {
      policyId: record.policy.id,
      origin: row.origin,
      id: row.id,
      version: row.version,
    }
    const id = ports.sourceId(source)
    const location = { id, ownerId, repositoryId, ownerGeneration, source }
    const access = {
      canManage: ownerAccess?.canManage === true,
      archived,
      subject,
    }
    const date = 'date' in item ? item.date : null
    const assignee = 'assignee' in item ? { assigneeLabel: item.assignee } : {}
    const completion = row.completedAt === undefined ? {} : { completedAt: row.completedAt }
    if (item.kind === 'task') {
      if (
        action !== 'read' &&
        action !== 'adopt' &&
        action !== 'complete' &&
        action !== 'change-date'
      )
        return { status: 'invalid' }
      const task: TaskFacts = { id, title: item.title, dueOn: date, ...assignee, ...completion }
      const result = await ports.task(
        action === 'read'
          ? { action }
          : action === 'adopt'
            ? { action, task }
            : action === 'change-date'
              ? { ...command, action: 'set-due-date', task }
              : { action, confirmed: task, now: ports.now() },
        access,
        location,
      )
      return result.status === 'ok'
        ? ({
            status: 'ok',
            item: {
              ...item,
              title: result.record.title,
              ...(('date' in item || result.record.dueOn) && {
                date: result.record.dueOn ?? null,
                assignee: result.record.assigneeLabel ?? null,
              }),
              ...('assignee' in item && { assignee: result.record.assigneeLabel ?? null }),
            },
            completedAt: result.record.completedAt,
          } as const)
        : result
    }
    if (item.kind === 'event' || item.kind === 'reminder') {
      const entry: CalendarEntry =
        item.kind === 'reminder'
          ? { id, kind: item.kind, title: item.title, date: item.date, ...completion }
          : { id, kind: item.kind, title: item.title, date, ...assignee }
      const result = await ports.calendar(
        action === 'change-date'
          ? { ...command, action: 'reschedule', confirmed: entry }
          : action === 'cancel'
            ? { action, confirmed: entry, now: ports.now() }
            : action === 'complete' && entry.kind === 'reminder'
              ? { action, confirmed: entry, now: ports.now() }
              : action === 'adopt'
                ? { action, entry }
                : { action: 'read' },
        access,
        location,
      )
      if (result.status !== 'ok') return result
      const current = result.record
      if (action === 'read' && current.cancelledAt !== undefined) return { status: 'inactive' }
      if (current.kind === 'reminder')
        return {
          status: 'ok',
          item: { kind: current.kind, title: current.title, date: current.date },
          completedAt: current.completedAt,
        } as const
      if ('assignee' in item || current.date === null)
        return {
          status: 'ok',
          item: {
            kind: current.kind,
            title: current.title,
            date: current.date,
            assignee: current.assigneeLabel ?? null,
          },
        }
      return {
        status: 'ok',
        item: { kind: current.kind, title: current.title, date: current.date },
      }
    }
    if (action === 'complete') return { status: 'invalid' } as const
    const facts = { id, title: item.title, sourceSubject: record.policy.subject }
    if (item.kind === 'expense') {
      if (action !== 'read' && action !== 'adopt' && action !== 'submit')
        return { status: 'invalid' }
      const result = await ports.expense(
        action === 'submit' ? command : { action },
        { ...facts, amount: item.amount, currency: item.currency, state: 'awaiting-evidence' },
        location,
        repository,
      )
      if (result.status !== 'ok') return result
      const { title, amount, currency } = result.record
      return {
        status: 'ok',
        item: { kind: item.kind, title, amount, currency },
        expense: { id: result.claimId, ownerId, state: result.record.state },
      } as const
    }
    if (action !== 'read' && action !== 'adopt' && action !== 'withdraw')
      return { status: 'invalid' }
    const result = await ports.announcement(
      action === 'withdraw' ? { action, now: ports.now() } : { action },
      facts,
      access,
      location,
    )
    if (result.status !== 'ok') return result
    if (action === 'read' && result.record.withdrawnAt !== undefined) return { status: 'inactive' }
    return { status: 'ok', item: { ...item, title: result.record.title } } as const
  }
}

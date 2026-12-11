import { isSupersededVersion, type VersionedOccurrence } from '../../../../core/event/fact.ts'
import type { NoticeState } from './notice-state.ts'

type Flags = { read: boolean; saved: boolean; done: boolean }

/** 以來源儲存庫、Issue 及接收者定位通知串，版本與時間用於辨識重送及重新訂閱。 */
export type ThreadAssignment = VersionedOccurrence & {
  repositoryId: string
  issueId: string
  recipientId: string
}

export type ThreadState = VersionedOccurrence &
  Flags & { subscribed: boolean; subscribedSince?: number }

export function applyAssignment(
  current: ThreadState | undefined,
  event: VersionedOccurrence,
): ThreadState {
  if (
    current &&
    (current.subscribed === false || event.occurredAt < (current.subscribedSince ?? 0))
  )
    return current
  if (current && isSupersededVersion(current.version, event.version)) return current
  return {
    ...current,
    ...event,
    subscribed: true,
    read: false,
    saved: current?.saved ?? false,
    done: false,
  }
}

/** Only resubscribing a muted thread moves the cutoff for later assignments. */
export function changeThreadFlags(
  currentSubscription: boolean | undefined,
  { field, value }: Pick<NoticeState, 'field' | 'value'>,
  now: number,
) {
  if (field === 'subscribed' && value && currentSubscription === false)
    return { subscribed: true, subscribedSince: now }
  return { [field]: value }
}

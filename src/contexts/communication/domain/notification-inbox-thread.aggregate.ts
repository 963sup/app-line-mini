import { isSupersededVersion } from '../../../core/event/event-fact.core.ts'
import type { VersionedOccurrence } from '../../../core/event/event-fact.core.ts'
import type { NoticeState } from './notification-inbox-notice-state.vo.ts'

export type CollaborationReason = 'mention' | 'participation' | 'subscription' | 'watch' | 'review'

type Flags = { read: boolean; saved: boolean; done: boolean }

/** 以來源儲存庫、Issue 及接收者定位通知串，版本與時間用於辨識重送及重新訂閱。 */
export type ThreadAssignment = VersionedOccurrence &
  Readonly<{
    repositoryId: string
    issueId: string
    recipientId: string
  }>

export type ThreadState = VersionedOccurrence &
  Flags &
  Readonly<{
    subscribed: boolean
    subscribedSince?: number
    resourceSubscribed: boolean
    mentionRevision?: number
    collaborationRevision?: number
    reason?: 'assignment' | CollaborationReason
  }>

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
    resourceSubscribed: true,
    occurredAt: Math.max(current?.occurredAt ?? 0, event.occurredAt),
    ...(current?.reason && {
      reason: event.occurredAt >= current.occurredAt ? ('assignment' as const) : current.reason,
    }),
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
  resourceSubscribed?: boolean,
) {
  if (
    field === 'subscribed' &&
    value &&
    (currentSubscription === false || resourceSubscribed === false)
  )
    return {
      subscribed: true,
      subscribedSince: now,
      ...(resourceSubscribed === false ? { resourceSubscribed: true } : {}),
    }
  return { [field]: value }
}

/** Apply a content-stream occurrence without comparing its revision to the assignment stream. */
export function applyMention(
  current: ThreadState | undefined,
  event: { contentRevision: number; occurredAt: number },
): ThreadState | undefined {
  if (
    current &&
    (current.subscribed === false || event.occurredAt < (current.subscribedSince ?? 0))
  )
    return current
  if ((current?.mentionRevision ?? 0) >= event.contentRevision) return current
  return {
    ...current,
    version: current?.version ?? 0,
    mentionRevision: event.contentRevision,
    resourceSubscribed: true,
    occurredAt: Math.max(current?.occurredAt ?? 0, event.occurredAt),
    reason:
      !current || event.occurredAt >= current.occurredAt
        ? 'mention'
        : (current.reason ?? 'assignment'),
    subscribed: true,
    read: false,
    saved: current?.saved ?? false,
    done: false,
  }
}

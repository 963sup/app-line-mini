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

type ThreadOccurrence = {
  occurredAt: number
  revision: number
} & (
  | { stream: 'version' }
  | { stream: 'mentionRevision' }
  | { stream: 'collaborationRevision'; reason: CollaborationReason }
)

/** The subscription cutoff and unread transition belong to the recipient's single thread.
 * Revisions remain independent per source stream; legacy assignments retain their absent reason. */
export function applyThreadOccurrence(
  current: ThreadState | undefined,
  event: ThreadOccurrence,
): ThreadState | undefined {
  const { stream, revision, occurredAt } = event
  if (current && (current.subscribed === false || occurredAt < (current.subscribedSince ?? 0)))
    return current
  if (
    stream === 'version'
      ? current && isSupersededVersion(current.version, revision)
      : isSupersededVersion(current?.[stream] ?? 0, revision)
  )
    return current
  const reason =
    stream === 'version' ? 'assignment' : stream === 'mentionRevision' ? 'mention' : event.reason
  return {
    ...current,
    version: current?.version ?? 0,
    [stream]: revision,
    resourceSubscribed: reason !== 'watch' || current?.resourceSubscribed === true,
    occurredAt: Math.max(current?.occurredAt ?? 0, occurredAt),
    ...((stream !== 'version' || current?.reason) && {
      reason:
        !current || occurredAt >= current.occurredAt ? reason : (current.reason ?? 'assignment'),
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

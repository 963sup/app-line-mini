import type { RepositoryEvent } from '../../collaboration/contracts/repository-public.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { applyThreadOccurrence } from '../domain/notification-inbox-thread.aggregate.ts'
import type {
  CollaborationCandidate,
  CollaborationDependencies,
  CollaborationFact,
} from '../ports/outbound/notification-collaboration.out-port.ts'

/** The durable consumer task advances one bounded page together with all effects in that page.
 * Direct reasons take precedence over participation, existing subscriptions and Watch.
 */
export async function receiveCollaborationEvent(
  scope: TransactionScope,
  event: RepositoryEvent,
  dependencies: CollaborationDependencies,
  cursor?: string,
): Promise<string | undefined> {
  const fact = collaborationFact(event)
  if (!fact) return
  const watchOnly = fact.type === 'issue.edited' || fact.type === 'issue.assigned'
  const [phase, position] = cursor?.split(':', 2) ?? [watchOnly ? 'watchers' : 'direct', '0']
  let candidates: Array<CollaborationCandidate>, next: string | undefined
  if (phase === 'direct') {
    const direct = new Map<string, CollaborationCandidate['reason']>()
    for (const id of fact.participantIds) direct.set(id, 'participation')
    for (const id of fact.mentionedUserIds) direct.set(id, 'mention')
    if (fact.reviewRequestedId) direct.set(fact.reviewRequestedId, 'review')
    const list = [...direct].sort(([a], [b]) => a.localeCompare(b))
    const start = Number(position || 0)
    candidates = list
      .slice(start, start + 20)
      .map(([recipientId, reason]) => ({ recipientId, reason }))
    next = list.length > start + 20 ? 'direct:' + (start + 20) : 'participants:'
  } else if (phase === 'participants') {
    // A create fact has no prior comments. Do not infer participants from later activity.
    const page = fact.type.endsWith('.created')
      ? { recipients: [] }
      : await dependencies.participants(scope, fact, position || undefined)
    candidates = page.recipients.map((recipientId) => ({ recipientId, reason: 'participation' }))
    next = page.next ? 'participants:' + page.next : 'subscribed:'
  } else if (phase === 'subscribed') {
    const page = fact.type.endsWith('.created')
      ? { candidates: [] }
      : await dependencies.subscribed(scope, fact, position || undefined)
    candidates = page.candidates
    next = page.next ? 'subscribed:' + page.next : 'watchers:'
  } else if (phase === 'watchers') {
    const page = await dependencies.watchers(scope, fact, position || undefined)
    candidates = page.candidates
    next = page.next ? 'watchers:' + page.next : undefined
  } else throw Error('Invalid collaboration delivery cursor')
  const unique = [
    ...new Map(candidates.map((candidate) => [candidate.recipientId, candidate])).values(),
  ]
  const changes = await Promise.all(
    unique
      .filter(
        (c) =>
          c.recipientId !== fact.actorId && !fact.excludedRecipientIds?.includes(c.recipientId),
      )
      .map(async (candidate) => {
        if (
          !(await dependencies.exists(scope, candidate.recipientId)) ||
          !(await dependencies.visible(scope, fact, candidate.recipientId))
        )
          return
        if (
          (await dependencies.readWatch(scope, candidate.recipientId, fact.repositoryId))?.policy
            .mode === 'ignored'
        )
          return
        const current = await dependencies.read(scope, fact, candidate.recipientId)
        const state = applyThreadOccurrence(current, {
          stream: 'collaborationRevision',
          revision: fact.collaborationRevision,
          occurredAt: fact.occurredAt,
          reason: candidate.reason,
        })
        return state && state !== current
          ? { recipientId: candidate.recipientId, state }
          : undefined
      }),
  )
  for (const change of changes)
    if (change) await dependencies.save(scope, fact, change.recipientId, change.state)
  return next
}

/** Legacy facts without a collaboration revision cannot manufacture a new notification.
 * Assignment and edit consumers already own their direct recipients. */
function collaborationFact(event: RepositoryEvent): CollaborationFact | undefined {
  return 'resourceKind' in event
    ? event
    : event.type === 'issue.closed' && event.collaborationRevision !== undefined
      ? {
          ...event,
          resourceKind: 'issue',
          resourceId: event.issueId,
          collaborationRevision: event.collaborationRevision,
          mentionedUserIds: [],
          participantIds: event.participantIds ?? [],
        }
      : event.type === 'issue.edited' && event.collaborationRevision !== undefined
        ? {
            ...event,
            resourceKind: 'issue',
            resourceId: event.issueId,
            collaborationRevision: event.collaborationRevision,
            mentionedUserIds: [],
            participantIds: [],
            excludedRecipientIds: event.newMentionedUserIds,
          }
        : event.type === 'issue.assigned' &&
            event.collaborationRevision !== undefined &&
            event.actorId
          ? {
              ...event,
              actorId: event.actorId,
              resourceKind: 'issue',
              resourceId: event.issueId,
              collaborationRevision: event.collaborationRevision,
              mentionedUserIds: [],
              participantIds: [],
              excludedRecipientIds: [event.recipientId],
            }
          : undefined
}

import type { CollaborationEventType } from './repository-collaboration-event.model.ts'

/** Stable workflow IDs participate in stored runs, receipts and public HTTP contracts. */
export const snapshotWorkflow = 'snapshot-inventory'
/** Internal receipts must never become selectable runs. */
export const internalClosureWorkflow = 'record-issue-closure'

const collaboration = [
  {
    id: 'issue',
    triggers: [
      'issue.created',
      'issue.commented',
      'issue.reopened',
      'issue.closed',
      'issue.edited',
      'issue.assigned',
    ],
  },
  {
    id: 'discussion',
    triggers: ['discussion.created', 'discussion.commented', 'discussion.answered'],
  },
  {
    id: 'pull',
    triggers: [
      'pull.created',
      'pull.review-requested',
      'pull.reviewed',
      'pull.commented',
      'pull.merged',
    ],
  },
] as const satisfies ReadonlyArray<{
  id: string
  triggers: ReadonlyArray<
    CollaborationEventType | 'issue.closed' | 'issue.edited' | 'issue.assigned'
  >
}>

/** Source staging and paged delivery share the same persistent subscription keys. */
export const collaborationRoutes = collaboration.flatMap(({ triggers }) =>
  triggers.map((type) => ({ name: 'notification-collaboration-' + type, type })),
)

/** Subscription names address existing pending deliveries. Handlers and policy stay with each consumer. */
export const repositorySubscriptions = {
  checkout: { name: 'finance-checkout', type: 'activity.checked-out' },
  privateCheckIn: { name: 'line-private-check-in', type: 'activity.checked-in' },
  privateCheckOut: { name: 'line-private-check-out', type: 'activity.checked-out' },
  assignment: { name: 'notification-inbox', type: 'issue.assigned' },
  mention: { name: 'notification-issue-mention', type: 'issue.edited' },
  achievement: { name: 'account-achievements', type: 'issue.closed' },
  closure: { name: 'repository-actions', type: 'issue.closed' },
  snapshot: { name: 'repository-snapshot-trigger', type: 'issue.closed' },
  line: { name: 'line-group-notification', type: 'issue.closed' },
} as const

/** Only this allowlist may be selected, dispatched or counted as public workflows. */
export const publicWorkflows = [{ id: snapshotWorkflow, name: 'Snapshot inventory' }] as const

/** The snapshot supports manual dispatch and two independently authorized triggers. */
export const snapshotTriggers = [
  'workflow_dispatch',
  'schedule',
  repositorySubscriptions.snapshot.type,
] as const

// Internal receipts can share a trigger type with a snapshot run. Check both identifiers.
export function matchesSnapshotTrigger(workflow: unknown, trigger: unknown) {
  return workflow === snapshotWorkflow && snapshotTriggers.some((type) => type === trigger)
}

/** Describe supported policies only. Never infer grants, subscriptions or delivery outcomes from this list. */
export const repositoryAutomations = [
  ...collaboration,
  { id: 'assignment', triggers: [repositorySubscriptions.assignment.type] },
  { id: 'mention', triggers: [repositorySubscriptions.mention.type] },
  { id: 'line', triggers: [repositorySubscriptions.line.type] },
  { id: 'achievement', triggers: [repositorySubscriptions.achievement.type] },
  { id: 'checkout', triggers: [repositorySubscriptions.checkout.type] },
  { id: 'milestone', triggers: ['schedule'] },
] as const

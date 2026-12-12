import type { RepositoryEvent } from '../../contexts/repository/contracts/index.ts'

/** Source staging and consumer registration use the same named route identities. */
export const collaborationRoutes = (
  [
    'issue.created',
    'issue.commented',
    'issue.reopened',
    'issue.closed',
    'issue.edited',
    'issue.assigned',
    'discussion.created',
    'discussion.commented',
    'discussion.answered',
    'pull.created',
    'pull.review-requested',
    'pull.reviewed',
    'pull.commented',
    'pull.merged',
  ] as const satisfies readonly RepositoryEvent['type'][]
).map((type) => ({ name: 'notification-collaboration-' + type, type }))

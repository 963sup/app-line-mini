import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import type {
  PullComment,
  PullRequest,
  Review,
} from './repository-review-pull-request.aggregate.ts'

export type ReviewIntent =
  | { action: 'request-review' | 'remove-review-request'; reviewerId: string }
  | { action: 'submit-review'; verdict: Review['verdict']; body: string }
  | { action: 'dismiss-review'; reviewId: string }
  | { action: 'comment-pull'; body: string; resourceId?: string }
  | {
      action: 'update-pull'
      title?: string
      body?: string
      draft?: boolean
      maintainerCanModify?: boolean
    }

export function pullVersion(pull: PullRequest) {
  return pull.revision ?? 1
}

export function applyReviewIntent(
  pull: PullRequest,
  intent: ReviewIntent,
  actor: string,
  id: string,
  at: number,
): PullRequest | undefined {
  if (pull.state !== 'open') return
  const current = pullVersion(pull)
  if (!canAdvanceVersion(current)) return
  const revision = current + 1
  const reviews = pull.reviews ?? [],
    requested = pull.requestedReviewers ?? []
  if (intent.action === 'update-pull') {
    if (intent.maintainerCanModify !== undefined && actor !== pull.authorId) return
    if (
      intent.maintainerCanModify === undefined &&
      intent.title === undefined &&
      intent.body === undefined &&
      intent.draft === undefined
    )
      return
    const title = intent.title?.trim() ?? pull.title
    if (!title) return
    return {
      ...pull,
      ...(intent.maintainerCanModify !== undefined && {
        maintainerCanModify: intent.maintainerCanModify,
      }),
      title,
      ...(intent.body !== undefined ? { body: intent.body } : {}),
      ...(intent.draft !== undefined ? { draft: intent.draft } : {}),
      revision,
    }
  }
  if (intent.action === 'request-review') {
    if (
      intent.reviewerId === pull.authorId ||
      requested.includes(intent.reviewerId) ||
      requested.length >= 20
    )
      return
    return { ...pull, requestedReviewers: [...requested, intent.reviewerId], revision }
  }
  if (intent.action === 'remove-review-request') {
    if (!requested.includes(intent.reviewerId)) return
    return {
      ...pull,
      requestedReviewers: requested.filter((r) => r !== intent.reviewerId),
      revision,
    }
  }
  if (intent.action === 'submit-review') {
    if ((intent.verdict !== 'commented' && actor === pull.authorId) || reviews.length >= 64) return
    const review: Review = {
      id,
      actorId: actor,
      headCommitId: pull.head.headCommitId,
      baseCommitId: pull.base.headCommitId,
      verdict: intent.verdict,
      body: intent.body,
      submittedAt: at,
    }
    return {
      ...pull,
      reviews: [...reviews, review],
      requestedReviewers: requested.filter((r) => r !== actor),
      revision,
    }
  }
  switch (intent.action) {
    case 'dismiss-review': {
      if (!reviews.some((r) => r.id === intent.reviewId && r.dismissedAt === undefined)) return
      return {
        ...pull,
        reviews: reviews.map((r) => (r.id === intent.reviewId ? { ...r, dismissedAt: at } : r)),
        revision,
      }
    }
    case 'comment-pull': {
      if (!intent.body.trim() || (pull.comments?.length ?? 0) >= 64) return
      const comment: PullComment = {
        id,
        actorId: actor,
        body: intent.body,
        createdAt: at,
        ...(intent.resourceId
          ? { resourceId: intent.resourceId, headCommitId: pull.head.headCommitId }
          : {}),
      }
      return { ...pull, comments: [...(pull.comments ?? []), comment], revision }
    }
  }
}

/** Latest decisive review per reviewer on the exact proposal; comment reviews do not invalidate decisions. */
export function currentDecisions(pull: PullRequest) {
  const result = new Map<string, Review>()
  for (const review of pull.reviews ?? []) {
    if (
      review.headCommitId === pull.head.headCommitId &&
      review.baseCommitId === pull.base.headCommitId &&
      review.verdict !== 'commented'
    )
      result.set(review.actorId, review)
  }
  return [...result.values()].filter(
    (r) => r.dismissedAt === undefined && r.actorId !== pull.authorId,
  )
}

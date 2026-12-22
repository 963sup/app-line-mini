import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import { editIssueContent, issueMetadata } from '../domain/repository-issue.aggregate.ts'
import type { IssueContentEdit, IssueEdited } from '../domain/repository-issue.aggregate.ts'
import { mentionedAccounts } from '../domain/repository-issue-mentions.service.ts'
import type {
  EditIssueDependencies,
  IssueEditTarget,
} from '../ports/outbound/repository-edit-issue.out-port.ts'

/** Commit one content revision, its prior snapshot and source fact; dispatch only after success. */
export async function editIssue(
  dependencies: EditIssueDependencies,
  target: IssueEditTarget,
  command: IssueContentEdit,
  now: number,
) {
  const result = await dependencies.unitOfWork.run(async (scope) => {
    const facts = await dependencies.read(scope, target)
    if (!facts) return { status: 'not-found' } as const
    if (facts.archived) return { status: 'conflict' } as const
    const { issue, canWrite } = facts
    const next = editIssueContent(issue, target.subject, canWrite, command)
    if (next.status !== 'ok') return next
    if (!next.titleChanged && !next.bodyChanged && !next.metadataChanged)
      return { status: 'ok', issue } as const
    if (!canAdvanceVersion(issue.collaborationRevision ?? 0)) return { status: 'conflict' } as const
    const mentions = next.bodyChanged
      ? await dependencies.mentions(scope, issue.repositoryId, next.body)
      : []
    const previous = new Set(mentionedAccounts(issue.body ?? ''))
    const event: IssueEdited = {
      type: 'issue.edited',
      id: issue.id + '.content.' + next.contentRevision,
      issueId: issue.id,
      repositoryId: issue.repositoryId,
      number: issue.number,
      actorId: target.subject,
      occurredAt: now,
      contentRevision: next.contentRevision,
      collaborationRevision: (issue.collaborationRevision ?? 0) + 1,
      titleChanged: next.titleChanged,
      bodyChanged: next.bodyChanged,
      ...(next.metadataChanged && { metadataChanged: true }),
      newMentionedUserIds: mentions.filter((uid) => !previous.has(uid)),
    }
    const patch = {
      ...next.metadata,
      title: next.title,
      body: next.body,
      contentRevision: next.contentRevision,
      collaborationRevision: event.collaborationRevision,
      updatedAt: Math.max(issue.updatedAt ?? 0, now),
      mentionedUserIds: [...new Set([...(issue.mentionedUserIds ?? []), ...mentions])],
    }
    await dependencies.save(scope, issue, patch, {
      ...issueMetadata(issue),
      revision: issue.contentRevision ?? 1,
      title: issue.title,
      body: issue.body ?? '',
      replacedBy: target.subject,
      replacedAt: now,
    })
    dependencies.events.publish(scope, event)
    return { status: 'ok', issue: { ...issue, ...patch }, event } as const
  })
  if (result.status !== 'ok') return result
  if ('event' in result && result.event) {
    try {
      await dependencies.events.dispatch(result.event)
    } catch (error) {
      dependencies.reportDeliveryError(error)
    }
  }
  return { status: 'ok', issue: result.issue } as const
}

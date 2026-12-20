import type { QueryClient } from '@tanstack/react-query'
import type { RepositoryScope } from '../repository-scope.model'
import type { IssueCommand } from './repository-write-issue.model'
import { refreshIssue } from '../issue/repository-refresh-issue.model'

type BlockBatch = {
  rows: Array<Extract<IssueCommand, { action: 'create' }>>
  active: () => boolean
  confirmed: (count: number) => void
}
export const commands = {
  /** Independent source transactions. Stop on the first unconfirmed row, then reconcile once. */
  createBlockIssues: async (
    client: QueryClient,
    { subject, ownerId, repositoryId }: RepositoryScope,
    batch: BlockBatch,
  ) => {
    const { writeIssue } = await import('./repository-write-issue.model')
    let count = 0
    try {
      for (const command of batch.rows) {
        if (!batch.active()) break
        await writeIssue(subject, ownerId, repositoryId, command)
        count++
        if (batch.active()) batch.confirmed(count)
      }
    } finally {
      await refreshIssue(client, subject, ownerId, repositoryId, 'create')
    }
  },
  issue: async (
    client: QueryClient,
    { subject, ownerId, repositoryId }: RepositoryScope,
    command: IssueCommand,
  ) => {
    const { writeIssue } = await import('./repository-write-issue.model')
    try {
      return await writeIssue(subject, ownerId, repositoryId, command)
    } finally {
      await refreshIssue(
        client,
        subject,
        ownerId,
        repositoryId,
        command.action,
        command.action === 'create' ? undefined : command.issueNumber,
      )
    }
  },
}

export type RepositoryCommand =
  | 'access.grant'
  | 'access.team'
  | 'workflow.change'
  | 'activity.record'
  | 'appointment.change'
  | 'discussion.receipt'
  | 'discussion.write'
  | 'notifications.manage'
  | 'notifications.update'
  | 'notifications.bulk'
  | 'issue.create'
  | 'issue.evidence'
  | 'issue.relations'
  | 'template.recognize'
  | 'template.save'
  | 'issue.change'
  | 'label.change'
  | 'milestone.change'
  | 'repository.create'
  | 'repository.edit'
  | 'repository.visibility'
  | 'repository.transfer'
  | 'repository.manage'
  | 'star.change'
  | 'star.organize'
  | 'watch.change'
  | 'version.suggestSteps'
  | 'version.change'
  | 'wiki.write'
  | 'wiki.edit'

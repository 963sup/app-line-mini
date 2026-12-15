import type { QueryClient } from '@tanstack/react-query'
import type { RepositoryScope } from '../scope'
import type { IssueCommand } from './issue'
import { refreshIssue } from '../issue/refresh-issue'

export const commands = {
  issue: async (
    client: QueryClient,
    { subject, ownerId, repositoryId }: RepositoryScope,
    command: IssueCommand,
  ) => {
    const { writeIssue } = await import('./issue')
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
  | 'version.change'
  | 'wiki.write'
  | 'wiki.edit'

import type { QueryClient } from '@tanstack/react-query'
import type { RepositoryScope } from '../../../query/query-repository-scope.model'
import type { IssueCommand } from './repository-write-issue.model'
import { refreshIssue } from '../issue/repository-refresh-issue.model'

export const commands = {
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
  | 'appointment.change'
  | 'discussion.receipt'
  | 'discussion.write'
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
  | 'version.suggestSteps'
  | 'version.change'
  | 'wiki.write'
  | 'wiki.edit'

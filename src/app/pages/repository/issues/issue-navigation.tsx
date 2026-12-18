import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry'
import { RepositoryLink } from '../../../layouts/mini-app/resource-navigation'
import * as msg from '@/app/i18n/generated/messages.js'
import type { IssueLinks } from './issue-workspace-page'

export function issueLinks(params: { ownerId: string; repositoryId: string }): IssueLinks {
  return {
    renderSource: (branch, hash, label) => (
      <RepositoryNavLink
        className="underline"
        to="/repositories/$ownerId/$repositoryId/content/documents"
        params={params}
        search={{ branch }}
        hash={hash}
      >
        {label}
      </RepositoryNavLink>
    ),
    renderIssueLink: (number) => (
      <RepositoryLink section="issues" params={{ ...params, number }}>
        {msg.view_issue_number({ number })}
      </RepositoryLink>
    ),
    renderRelation: (ref) => (
      <RepositoryLink section="issues" params={ref}>
        #{ref.number} {ref.title}
      </RepositoryLink>
    ),
    renderEvidence: (ref) => (
      <RepositoryNavLink
        to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
        params={{ ...params, fileId: ref.fileId }}
        hash={ref.revisionId}
      >
        {ref.title}
        {msg.version_suffix({ version: ref.version })}
      </RepositoryNavLink>
    ),
  }
}

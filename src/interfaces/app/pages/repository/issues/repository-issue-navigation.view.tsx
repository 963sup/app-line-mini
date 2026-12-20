import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry.view'
import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import type { IssueLinks } from './repository-issue-workspace.page'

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

import { Link } from '@tanstack/react-router'
import type { IssueLinks } from '../../../../../../app/pages/repository/issue-workspace-page'

export function issueLinks(params: { ownerId: string; repositoryId: string }): IssueLinks {
  return {
    renderIssueLink: (number) => (
      <Link
        to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
        params={{ ...params, issueNumber: String(number) }}
      >
        查看 #{number}
      </Link>
    ),
    renderRelation: (ref) => (
      <Link
        to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
        params={{
          ownerId: ref.ownerId,
          repositoryId: ref.repositoryId,
          issueNumber: String(ref.number),
        }}
      >
        #{ref.number} {ref.title}
      </Link>
    ),
    renderEvidence: (ref) => (
      <Link
        to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
        params={{ ...params, fileId: ref.fileId }}
        hash={ref.revisionId}
      >
        {ref.title} · 版本 {ref.version}
      </Link>
    ),
  }
}

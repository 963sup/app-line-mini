import * as m from '@/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import type { ProfileRepositoryLinks } from '../../../app/pages/profile/profile-repository-overview'

export const profileRepositoryLinks: ProfileRepositoryLinks = {
  viewAll: (ownerId) => (
    <Link to="/repositories/$ownerId" params={{ ownerId }}>
      {m.view_all()}
    </Link>
  ),
  renderRepository: (ownerId, repo) => (
    <Link to="/repositories/$ownerId/$repositoryId" params={{ ownerId, repositoryId: repo.id }}>
      {repo.name}
    </Link>
  ),
  renderContribution: (issue) => (
    <Link
      to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
      params={{
        ownerId: issue.ownerId,
        repositoryId: issue.repositoryId,
        issueNumber: String(issue.number),
      }}
    >
      #{issue.number} {issue.title}
    </Link>
  ),
}

import { RepositoryLink } from '../../../layouts/mini-app/resource-navigation'
import * as m from '@/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import type { ProfileRepositoryLinks } from './profile-repository-overview'

export const profileRepositoryLinks: ProfileRepositoryLinks = {
  viewAll: (ownerId) => (
    <Link to="/repositories/$ownerId" params={{ ownerId }}>
      {m.view_all()}
    </Link>
  ),
  renderRepository: (ownerId, repo) => (
    <RepositoryLink params={{ ownerId, repositoryId: repo.id }}>{repo.name}</RepositoryLink>
  ),
  renderContribution: (issue) => (
    <RepositoryLink section="issues" params={issue}>
      #{issue.number} {issue.title}
    </RepositoryLink>
  ),
}

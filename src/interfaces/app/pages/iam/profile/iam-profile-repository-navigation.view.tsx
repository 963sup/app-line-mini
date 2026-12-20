import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import type { ProfileRepositoryLinks } from './iam-profile-repository-overview.view'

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

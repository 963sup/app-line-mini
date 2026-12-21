import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense } from 'react'
import { Link } from '@tanstack/react-router'
import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import {
  PopularRepositories,
  ProfileContributions,
} from '../../../features/repository/profile/repository-profile.entry'

export function renderProfileRepositoryLink(ownerId: string, repo: { id: string; name: string }) {
  return <RepositoryLink params={{ ownerId, repositoryId: repo.id }}>{repo.name}</RepositoryLink>
}

export function ProfileRepositoryOverview({
  subject,
  ownerId,
}: {
  subject: string
  ownerId: string
}) {
  return (
    <>
      <PopularRepositories
        subject={subject}
        ownerId={ownerId}
        viewAll={
          <Link to="/repositories/$ownerId" params={{ ownerId }}>
            {m.view_all()}
          </Link>
        }
        renderLink={(repo) => renderProfileRepositoryLink(ownerId, repo)}
      />
      <Suspense fallback={<p role="status">{m.loading_contributions()}</p>}>
        <ProfileContributions
          key={ownerId}
          subject={subject}
          profileId={ownerId}
          renderLink={(issue) => (
            <RepositoryLink section="issues" params={issue}>
              #{issue.number} {issue.title}
            </RepositoryLink>
          )}
        />
      </Suspense>
    </>
  )
}

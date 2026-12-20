import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import {
  PopularRepositories,
  ProfileContributions,
} from '../../../features/repository/profile/repository-profile.entry'

export interface ProfileRepositoryLinks {
  viewAll: (ownerId: string) => ReactNode
  renderRepository: (
    ownerId: string,
    repo: Parameters<ComponentProps<typeof PopularRepositories>['renderLink']>[0],
  ) => ReactNode
  renderContribution: ComponentProps<typeof ProfileContributions>['renderLink']
}

export function ProfileRepositoryOverview({
  subject,
  ownerId,
  links,
}: {
  subject: string
  ownerId: string
  links: ProfileRepositoryLinks
}) {
  return (
    <>
      <PopularRepositories
        subject={subject}
        ownerId={ownerId}
        viewAll={links.viewAll(ownerId)}
        renderLink={(repo) => links.renderRepository(ownerId, repo)}
      />
      <Suspense fallback={<p role="status">{m.loading_contributions()}</p>}>
        <ProfileContributions
          key={ownerId}
          subject={subject}
          profileId={ownerId}
          renderLink={links.renderContribution}
        />
      </Suspense>
    </>
  )
}

import type { ComponentProps } from 'react'
import { IssueMentionPicker } from '../../../widgets/issue-mentions'
import { discussionAnnouncementReceipt } from '../../../features/account/read-receipt'
import { RepositoryDiscussions } from '../../../features/repository'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context'

export function RepositoryDiscussionsPage({
  browse,
  renderThread,
  communityInsightsLink,
}: {
  browse: NonNullable<ComponentProps<typeof RepositoryDiscussions>['browse']>
} & {
  renderThread: ComponentProps<typeof RepositoryDiscussions>['renderThread']
  communityInsightsLink: ComponentProps<typeof RepositoryDiscussions>['communityInsightsLink']
}) {
  const { subject, ownerId, repositoryId } = useRepositoryPageContext()
  return (
    <RepositoryDiscussions
      announcementReceipt={discussionAnnouncementReceipt}
      scope={{ subject, ownerId, repositoryId }}
      renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
      browse={browse}
      communityInsightsLink={communityInsightsLink}
      renderThread={renderThread}
    />
  )
}

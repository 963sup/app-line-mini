import type { ComponentProps } from 'react'
import { IssueMentionPicker } from '../../widgets/issue-mentions'
import { RepositoryDiscussions } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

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
  const { subject, repositoryId } = useRepositoryPageContext()
  return (
    <RepositoryDiscussions
      scope={{ subject, repositoryId }}
      renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
      browse={browse}
      communityInsightsLink={communityInsightsLink}
      renderThread={renderThread}
    />
  )
}

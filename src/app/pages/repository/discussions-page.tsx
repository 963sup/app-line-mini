import { IssueMentionPicker } from '../../widgets/issue-mentions'
import { RepositoryDiscussions } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryDiscussionsPage({
  browse,
  renderThread,
  communityInsightsLink,
}: {
  browse: NonNullable<import('react').ComponentProps<typeof RepositoryDiscussions>['browse']>
} & {
  renderThread: import('react').ComponentProps<typeof RepositoryDiscussions>['renderThread']
  communityInsightsLink: import('react').ComponentProps<
    typeof RepositoryDiscussions
  >['communityInsightsLink']
}) {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <RepositoryDiscussions
      scope={{ subject, repositoryId }}
      renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
      canManage={canManage}
      browse={browse}
      archived={archived}
      communityInsightsLink={communityInsightsLink}
      renderThread={renderThread}
    />
  )
}

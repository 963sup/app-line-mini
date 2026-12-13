import * as m from '@/app/i18n/generated/messages.js'
import { IssueMentionPicker } from '../../widgets/issue-mentions'
import { RepositoryDiscussions } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function DiscussionDetailPage({
  number,
  renderIssue,
  backLink,
}: { number: number } & {
  renderIssue: import('react').ComponentProps<typeof RepositoryDiscussions>['renderIssue']
  backLink: import('react').ReactNode
}) {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <div className="page-split">
      <nav aria-label={m.discussion_navigation()} className="page-subnav">
        {backLink}
      </nav>
      <RepositoryDiscussions
        scope={{ subject, repositoryId }}
        renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
        number={number}
        canManage={canManage}
        archived={archived}
        renderIssue={renderIssue}
      />
    </div>
  )
}

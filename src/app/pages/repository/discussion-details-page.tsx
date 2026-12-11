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
      <nav aria-label="討論導覽" className="page-subnav">
        {backLink}
      </nav>
      <RepositoryDiscussions
        scope={{ subject, repositoryId }}
        number={number}
        canManage={canManage}
        archived={archived}
        renderIssue={renderIssue}
      />
    </div>
  )
}

import type { ComponentProps, ReactNode } from 'react'
import * as m from '@/app/i18n/generated/messages.js'
import { IssueMentionPicker } from '../../widgets/issue-mentions'
import { RepositoryDiscussions } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function DiscussionDetailPage({
  number,
  renderIssue,
  backLink,
}: { number: number } & {
  renderIssue: ComponentProps<typeof RepositoryDiscussions>['renderIssue']
  backLink: ReactNode
}) {
  const { subject, repositoryId } = useRepositoryPageContext()
  return (
    <div className="page-split">
      <nav aria-label={m.discussion_navigation()} className="page-subnav">
        {backLink}
      </nav>
      <RepositoryDiscussions
        scope={{ subject, repositoryId }}
        renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
        number={number}
        renderIssue={renderIssue}
      />
    </div>
  )
}

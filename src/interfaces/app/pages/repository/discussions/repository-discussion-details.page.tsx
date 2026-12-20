import type { ComponentProps, ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { IssueMentionPicker } from '../../../widgets/issue-mentions/issue-mentions-public.entry'
import { discussionAnnouncementReceipt } from '../../../features/account/read-receipt/account-read-receipt.entry'
import { RepositoryDiscussions } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function DiscussionDetailPage({
  number,
  renderIssue,
  backLink,
}: { number: number } & {
  renderIssue: ComponentProps<typeof RepositoryDiscussions>['renderIssue']
  backLink: ReactNode
}) {
  const { subject, ownerId, repositoryId } = useRepositoryPageContext()
  return (
    <div className="page-split">
      <nav aria-label={m.discussion_navigation()} className="page-subnav">
        {backLink}
      </nav>
      <RepositoryDiscussions
        announcementReceipt={discussionAnnouncementReceipt}
        scope={{ subject, ownerId, repositoryId }}
        renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
        number={number}
        renderIssue={renderIssue}
      />
    </div>
  )
}

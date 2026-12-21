import type { ComponentProps, ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { IssueMentionPicker } from '../../../widgets/issue-mentions/issue-mentions-public.entry'
import { discussionAnnouncementReceipt } from '../../../features/account/read-receipt/account-read-receipt.entry'
import { RepositoryDiscussions } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

type Discussions = ComponentProps<typeof RepositoryDiscussions>

export function RepositoryDiscussionsPage(
  props:
    | {
        browse: NonNullable<Discussions['browse']>
        renderThread: Discussions['renderThread']
        communityInsightsLink: Discussions['communityInsightsLink']
      }
    | {
        number: number
        renderIssue: Discussions['renderIssue']
        backLink: ReactNode
      },
) {
  const { subject, ownerId, repositoryId } = useRepositoryPageContext()
  const discussions = (
    <RepositoryDiscussions
      announcementReceipt={discussionAnnouncementReceipt}
      scope={{ subject, ownerId, repositoryId }}
      renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
      {...('number' in props ? { number: props.number, renderIssue: props.renderIssue } : props)}
    />
  )
  return 'number' in props ? (
    <div className="page-split">
      <nav aria-label={m.discussion_navigation()} className="page-subnav">
        {props.backLink}
      </nav>
      {discussions}
    </div>
  ) : (
    discussions
  )
}

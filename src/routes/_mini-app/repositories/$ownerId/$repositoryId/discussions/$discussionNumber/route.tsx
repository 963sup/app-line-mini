import * as m from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { DiscussionDetailPage } from '../../../../../../../app/pages/repository/discussion-details-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/discussions/$discussionNumber',
)({
  loader: ({ params }) => {
    const number = Number(params.discussionNumber)
    if (!/^[1-9]\d*$/.test(params.discussionNumber) || !Number.isSafeInteger(number))
      throw notFound()
    return number
  },
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  return (
    <DiscussionDetailPage
      renderIssue={(number) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{ ownerId, repositoryId, issueNumber: String(number) }}
        >
          {m.view_issue_number_full({ number })}
        </Link>
      )}
      backLink={
        <Link
          to="/repositories/$ownerId/$repositoryId/discussions"
          params={{ ownerId, repositoryId }}
        >
          {m.discussion_list()}
        </Link>
      }
      number={Route.useLoaderData()}
    />
  )
}

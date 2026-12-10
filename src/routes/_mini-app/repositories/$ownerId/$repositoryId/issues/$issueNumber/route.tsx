import { issueLinks } from '../-issue-links'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { IssueDetailPage } from '../../../../../../../app/pages/repository/issue-details-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/issues/$issueNumber',
)({
  beforeLoad: ({ params }) => {
    if (!/^[1-9]\d*$/.test(params.issueNumber) || !Number.isSafeInteger(Number(params.issueNumber)))
      throw notFound()
  },
  component: RoutePage,
})

function RoutePage() {
  return (
    <IssueDetailPage
      links={issueLinks(Route.useParams())}
      issueNumber={Number(Route.useParams().issueNumber)}
    />
  )
}

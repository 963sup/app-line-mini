import { RepositoryItemShare } from '../../../layouts/repository/repository-item-navigation-entry.view'
import { parseResourceNumber } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { issueLinks } from './repository-issue-navigation.view'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { IssueWorkspacePage } from './repository-issue-workspace.page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/issues/$issueNumber',
)({
  beforeLoad: ({ params }) => {
    const number = parseResourceNumber(params.issueNumber)
    if (number === undefined) throw notFound()
  },
  component: RoutePage,
})

function RoutePage() {
  const issueNumber = Number(Route.useParams().issueNumber)
  return (
    <>
      <RepositoryItemShare section="issues" number={issueNumber} />
      <IssueWorkspacePage links={issueLinks(Route.useParams())} issueNumber={issueNumber} />
    </>
  )
}

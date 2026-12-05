import { createFileRoute, notFound } from '@tanstack/react-router'
import { IssuePage } from './-issue-page'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/issues/$issueNumber')({
  beforeLoad: ({ params }) => {
    if (!/^[1-9]\d*$/.test(params.issueNumber) || !Number.isSafeInteger(Number(params.issueNumber)))
      throw notFound()
  },
  component: IssueDetail,
})

function IssueDetail() {
  return <IssuePage issueNumber={Number(Route.useParams().issueNumber)} />
}

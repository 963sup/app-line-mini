import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { RepositoryDiscussions } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'
export const Route = createFileRoute(
  '/_workspace/repositories/$ownerId/$repositoryId/discussions/$discussionNumber',
)({
  loader: ({ params }) => {
    const number = Number(params.discussionNumber)
    if (!/^[1-9]\d*$/.test(params.discussionNumber) || !Number.isSafeInteger(number))
      throw notFound()
    return number
  },
  component: Page,
})
function Page() {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPage()
  const number = Route.useLoaderData()
  return (
    <>
      <Link
        to="/repositories/$ownerId/$repositoryId/discussions"
        params={{ ownerId, repositoryId }}
      >
        討論清單
      </Link>
      <RepositoryDiscussions
        scope={{ subject, repositoryId }}
        number={number}
        canManage={canManage}
        archived={archived}
      />
    </>
  )
}

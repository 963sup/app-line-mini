import { createFileRoute, Link, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/issues')({
  component: IssueNavigation,
})

function IssueNavigation() {
  const params = Route.useParams()
  return (
    <>
      <nav aria-label="Issues" className="mb-4 flex flex-wrap gap-4 text-sm">
        <Link
          to="/repositories/$ownerId/$repositoryId/issues"
          params={params}
          activeOptions={{ exact: true }}
        >
          Issue 清單
        </Link>
        <Link to="/repositories/$ownerId/$repositoryId/issues/labels" params={params}>
          Labels
        </Link>
        <Link to="/repositories/$ownerId/$repositoryId/issues/milestones" params={params}>
          Milestones
        </Link>
      </nav>
      <Outlet />
    </>
  )
}

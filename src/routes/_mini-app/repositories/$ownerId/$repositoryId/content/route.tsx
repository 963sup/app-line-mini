import { createFileRoute, Link, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/content')({
  component: ContentRoute,
})

function ContentRoute() {
  const params = Route.useParams()
  return (
    <>
      <nav aria-label="Repository Content" className="page-subnav">
        <Link to="/repositories/$ownerId/$repositoryId/content/files" params={params}>
          Files
        </Link>
        <Link to="/repositories/$ownerId/$repositoryId/content/versions" params={params}>
          Versions
        </Link>
      </nav>
      <Outlet />
    </>
  )
}

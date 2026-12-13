import * as navMsg from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/content')({
  component: ContentRoute,
})

function ContentRoute() {
  const params = Route.useParams()
  return (
    <>
      <nav aria-label={navMsg.repository_content_nav()} className="page-subnav">
        <Link to="/repositories/$ownerId/$repositoryId/content/files" params={params}>
          {navMsg.files_nav()}
        </Link>
      </nav>
      <Outlet />
    </>
  )
}

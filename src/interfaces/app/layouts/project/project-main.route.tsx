import { parseResourceNumber } from '../../../../contexts/collaboration/contracts/project-client.api'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { CalendarRange, Columns3, Grid2X2, Table2 } from 'lucide-react'
import { Link, Outlet, createFileRoute, notFound } from '@tanstack/react-router'
import { ProjectLayout } from './project-main.layout'
import { readPublicProject } from '../../features/project/project-public.entry'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/$projectNumber')({
  loader: async ({ params, abortController }) => {
    const number = parseResourceNumber(params.projectNumber)
    if (number === undefined) throw notFound()
    return {
      number,
      summary: await readPublicProject({
        signal: abortController.signal,
        data: { ownerId: params.ownerId, number: params.projectNumber },
      }),
    }
  },
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { number, summary } = Route.useLoaderData()
  const navigate = Route.useNavigate()
  return (
    <ProjectLayout
      ownerId={params.ownerId}
      number={number}
      publicTitle={summary.status === 'ok' ? summary.container.title : undefined}
      backLink={<Link to="/home">{m.back_home()}</Link>}
      onViewSaved={(viewId) =>
        void navigate({
          to: '/projects/$ownerId/$projectNumber/views/$viewId',
          params: { ...params, viewId },
        })
      }
      renderNavigation={(views, manage, newView) => (
        <nav
          aria-label={m.project()}
          className="resource-tabs flex min-w-0 items-center gap-3 overflow-x-auto border-b pb-2 text-sm [&_a]:inline-flex [&_a]:shrink-0 [&_a]:items-center [&_a]:gap-1.5 [&_svg]:size-4"
        >
          <Link
            to="/projects/$ownerId/$projectNumber"
            params={params}
            activeOptions={{ exact: true }}
          >
            <Table2 aria-hidden />
            {m.table_nav()}
          </Link>
          {views?.map((view) => (
            <Link
              key={view.id}
              to="/projects/$ownerId/$projectNumber/views/$viewId"
              params={{ ...params, viewId: view.id }}
            >
              {view.layout === 'board' ? (
                <Columns3 aria-label={m.repo_board()} />
              ) : view.layout === 'roadmap' ? (
                <CalendarRange aria-label={m.repo_roadmap()} />
              ) : view.layout === 'matrix' ? (
                <Grid2X2 aria-label={m.repo_matrix()} />
              ) : (
                <Table2 aria-label={m.table_nav()} />
              )}
              {view.name}
            </Link>
          ))}
          {newView}
          <div className="flex-1" />
          <Link to="/projects/$ownerId/$projectNumber/insights" params={params}>
            {m.insights_nav()}
          </Link>
          {manage && (
            <Link to="/projects/$ownerId/$projectNumber/settings" params={params}>
              {m.settings_zh()}
            </Link>
          )}
        </nav>
      )}
    >
      <Outlet />
    </ProjectLayout>
  )
}

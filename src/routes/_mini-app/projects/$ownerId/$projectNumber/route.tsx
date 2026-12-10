import { createFileRoute, Link, notFound, Outlet } from '@tanstack/react-router'
import { ProjectLayout } from '../../../../../app/layouts/project/project-layout'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/$projectNumber')({
  loader: async ({ params, abortController }) => {
    const number = Number(params.projectNumber)
    if (!/^[1-9]\d*$/.test(params.projectNumber) || !Number.isSafeInteger(number)) throw notFound()
    const { run: readPublicProject } =
      await import('../../../../functions/project/project/read-public-container.functions')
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
  return (
    <ProjectLayout
      ownerId={params.ownerId}
      number={number}
      publicTitle={summary.status === 'ok' ? summary.container.title : undefined}
      backLink={<Link to="/">返回首頁</Link>}
      renderNavigation={(views, manage) => (
        <nav aria-label="Project" className="resource-tabs flex flex-wrap gap-4 border-b pb-2">
          <Link
            to="/projects/$ownerId/$projectNumber"
            params={params}
            activeOptions={{ exact: true }}
          >
            項目
          </Link>
          {views?.map((view) => (
            <Link
              key={view.id}
              to="/projects/$ownerId/$projectNumber/views/$viewId"
              params={{ ...params, viewId: view.id }}
            >
              {view.name}
            </Link>
          ))}
          <Link to="/projects/$ownerId/$projectNumber/insights" params={params}>
            Insights
          </Link>
          {manage && (
            <Link to="/projects/$ownerId/$projectNumber/settings" params={params}>
              設定
            </Link>
          )}
        </nav>
      )}
    >
      <Outlet />
    </ProjectLayout>
  )
}

import { failureText } from '../../../../../integrations/http/failure-text'
import { createFileRoute, Link, notFound, Outlet } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useWorkspace } from '../../../-workspace-context'
import { projectListOptions } from '../../../../../contexts/project/ui'
import { ProjectPage } from './-project-page'
import { Button } from '../../../../../shadcn/components/ui/button'

export const Route = createFileRoute('/_workspace/projects/$ownerId/$projectNumber')({
  loader: async ({ params, abortController }) => {
    const number = Number(params.projectNumber)
    if (!/^[1-9]\d*$/.test(params.projectNumber) || !Number.isSafeInteger(number)) throw notFound()
    const { readPublicProject } = await import('../../../../../contexts/project/ui')
    return {
      number,
      summary: await readPublicProject({
        signal: abortController.signal,
        data: { ownerId: params.ownerId, number: params.projectNumber },
      }),
    }
  },
  component: Layout,
})

function Layout() {
  const { summary } = Route.useLoaderData()
  const session = useWorkspace()
  if (!session) return summary.status === 'ok' ? <h1>{summary.container.title}</h1> : null
  return <Shell subject={session.account.id} />
}

function Shell({ subject }: { subject: string }) {
  const params = Route.useParams()
  const { number, summary } = Route.useLoaderData()
  const query = useQuery(projectListOptions(subject, params.ownerId))
  const project = query.data?.projects.find((p) => p.number === number)
  if (query.isPending) return <p role="status">載入專案中…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  if (!project && summary.status === 'ok') return <h1>{summary.container.title}</h1>
  if (!project) return <p role="status">找不到可存取的專案。</p>
  const manage = subject === params.ownerId || query.data?.canCreate === true
  return (
    <ProjectPage.Provider value={{ project, manage, subject }}>
      <div className="mx-auto grid max-w-6xl gap-5 p-4">
        <header>
          <Link to="/">返回工作區</Link>
          <h1 className="mt-4 text-2xl font-semibold">{project.title}</h1>
        </header>
        <nav aria-label="Project" className="resource-tabs flex flex-wrap gap-4 border-b pb-2">
          <Link to="/projects/$ownerId/$projectNumber" params={params} activeOptions={{ exact: true }}>
            項目
          </Link>
          {project.views?.map((view) => (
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
        <Outlet />
      </div>
    </ProjectPage.Provider>
  )
}

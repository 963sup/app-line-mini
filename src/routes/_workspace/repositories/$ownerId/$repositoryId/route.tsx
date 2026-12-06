import { failureText } from '../../../../../integrations/http/failure-text'
import { createFileRoute, Link, Outlet, notFound, useMatchRoute } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '../../../-workspace-context'
import { projectKeys } from '../../../../../contexts/project/ui'
import { useRepositoryList, RepositoryStar } from '../../../../../contexts/repository/ui'
import { Button } from '../../../../../shadcn/components/ui/button'
import { RepositoryPageContext } from './-repository-context'

const tabs = [
  ['Documents', '/repositories/$ownerId/$repositoryId/documents'],
  ['Contracts', '/repositories/$ownerId/$repositoryId/contracts'],
  ['Issues', '/repositories/$ownerId/$repositoryId/issues'],
  ['Discussions', '/repositories/$ownerId/$repositoryId/discussions'],
  ['Actions', '/repositories/$ownerId/$repositoryId/actions'],
  ['Projects', '/repositories/$ownerId/$repositoryId/projects'],
  ['Wiki', '/repositories/$ownerId/$repositoryId/wiki'],
  ['Insights', '/repositories/$ownerId/$repositoryId/pulse'],
] as const

const projectTools = [
  ['Linked projects', '/repositories/$ownerId/$repositoryId/projects'],
  ['Labels', '/repositories/$ownerId/$repositoryId/labels'],
  ['Milestones', '/repositories/$ownerId/$repositoryId/milestones'],
] as const

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId')({
  beforeLoad: ({ params }) => {
    if (
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(params.repositoryId) ||
      !params.ownerId.trim() ||
      params.ownerId.length > 512
    )
      throw notFound()
  },
  loader: async ({ params, abortController }) => {
    const { readPublicRepository } = await import('../../../../../contexts/repository/ui')
    return readPublicRepository({
      data: { ownerId: params.ownerId, id: params.repositoryId },
      signal: abortController.signal,
    })
  },
  component: RepositoryRoute,
})

function RepositoryRoute() {
  const summary = Route.useLoaderData()
  const session = useWorkspace()
  if (!session) return summary.status === 'ok' ? <h1>{summary.container.title}</h1> : null
  return <RepositoryShell subject={session.account.id} owners={session.resourceOwners} />
}

function RepositoryShell({
  subject,
  owners,
}: {
  subject: string
  owners: NonNullable<ReturnType<typeof useWorkspace>>['resourceOwners']
}) {
  const summary = Route.useLoaderData()
  const params = Route.useParams()
  const match = useMatchRoute()
  const inProjectTools = projectTools.some(([, to]) => match({ to, params }))
  const { ownerId, repositoryId } = params
  const client = useQueryClient()
  const query = useRepositoryList(subject, ownerId)
  const entry = query.data?.repositories.find((repository) => repository.id === repositoryId)
  const canManage = query.data?.canCreate === true
  const refreshProjects = () =>
    client.invalidateQueries({ queryKey: projectKeys.ownerScope(subject) })

  if (query.isPending) return <p role="status">載入 Repository…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  if (!entry && summary.status === 'ok') return <h1>{summary.container.title}</h1>
  if (!entry) return <p role="status">找不到可存取的 Repository。</p>

  return (
    <>
      <Link to="/">返回工作區</Link>
      <h1 className="my-5 text-2xl font-semibold">{entry.name}</h1>
      <RepositoryStar subject={subject} repositoryId={repositoryId} />
      {entry.archived && <p role="status">此 Repository 已封存，來源內容為唯讀。</p>}
      <nav aria-label="Repository" className="resource-tabs mb-5 flex flex-wrap gap-x-4 gap-y-2 border-b pb-2">
        {tabs.map(([label, to]) => (
          <Link
            aria-current={label === 'Projects' && inProjectTools ? 'page' : undefined}
            key={to}
            to={to}
            params={params}
          >
            {label}
          </Link>
        ))}
        {ownerId.startsWith('organization:') && (
          <Link to="/repositories/$ownerId/$repositoryId/attendance" params={params}>
            Attendance
          </Link>
        )}
        {canManage && (
          <Link to="/repositories/$ownerId/$repositoryId/settings" params={params}>
            Settings
          </Link>
        )}
      </nav>
      {inProjectTools && (
        <nav aria-label="Repository project tools" className="resource-tabs mb-4 flex flex-wrap gap-3">
          {projectTools.map(([label, to]) => (
            <Link key={to} to={to} params={params} className="aria-[current=page]:underline">{label}</Link>
          ))}
        </nav>
      )}
      <RepositoryPageContext.Provider
        value={{
          subject,
          ownerId,
          repositoryId,
          name: entry.name,
          visibility: entry.visibility,
          canManage,
          archived: entry.archived === true,
          owners,
          refreshProjects,
        }}
      >
        <Outlet />
      </RepositoryPageContext.Provider>
    </>
  )
}

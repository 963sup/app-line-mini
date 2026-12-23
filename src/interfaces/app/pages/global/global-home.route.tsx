import { lazy } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

import {
  LineWork,
  workActions,
} from '../../features/interaction/group-binding/interaction-line-work.entry'

const HomeContent = lazy(() => import('./global-home.page'))

const Management = lazy(async () => ({
  default: (await import('../../workflows/line-management/line-management-public.entry'))
    .LineManagement,
}))
function isWork(value: ManagementAction): value is (typeof workActions)[number] {
  return workActions.some((v) => v === value)
}
const actions = [
  ...workActions,
  'owned',
  'participating',
  'new-enterprise',
  'organizations',
  'enterprises',
  'repositories',
  'bind',
  'bind-project',
] as const
type ManagementAction = (typeof actions)[number]
export const Route = createFileRoute('/_mini-app/home')({
  validateSearch: (raw): { line?: ManagementAction; groupId?: string } => {
    const line = actions.find((action) => action === raw.line)
    const groupId =
      (workActions.some((v) => v === line) || line === 'bind') &&
      typeof raw.groupId === 'string' &&
      /^C[0-9a-f]{32}$/i.test(raw.groupId)
        ? raw.groupId
        : undefined
    return { line: line === 'bind' && !groupId ? undefined : line, groupId }
  },
  component: RoutePage,
})

function RoutePage() {
  const { workspace, team, line, groupId } = Route.useSearch()
  const session = useMiniAppContext()
  const navigate = useNavigate()
  if (!session) return null

  if (line && !isWork(line))
    return (
      <Management
        key={JSON.stringify([session.account.id, line, groupId])}
        action={line}
        groupId={groupId}
        subject={session.account.id}
        directory={session.directory}
        renderScope={(row, active) => (
          <Link
            key={row.id}
            className="rounded-lg border p-3 aria-current:bg-muted"
            activeOptions={{ exact: true }}
            aria-current={active ? 'page' : undefined}
            to="/home"
            search={{ line, workspace: row.id, team: undefined }}
          >
            {row.name}
          </Link>
        )}
        renderProject={(ownerId, project) => (
          <Link
            key={project.number}
            className="underline"
            to="/projects/$ownerId/$projectNumber"
            params={{ ownerId, projectNumber: String(project.number) }}
            search={{ workspace: ownerId }}
          >
            #{project.number} · {project.title}
          </Link>
        )}
        renderAccountLink={(row, enterprise) => {
          const search = { workspace: row.id, team: undefined, section: undefined }
          return enterprise ? (
            <Link
              key={row.id}
              className="underline"
              to="/enterprises/$enterpriseId"
              params={{ enterpriseId: row.id }}
              search={search}
            >
              {row.name}
            </Link>
          ) : (
            <Link
              key={row.id}
              className="underline"
              to="/organizations/$organizationId"
              params={{ organizationId: row.id }}
              search={search}
            >
              {row.name}
            </Link>
          )
        }}
        onEnterpriseCreated={(id) => {
          void navigate({
            to: '/enterprises/$enterpriseId',
            params: { enterpriseId: id },
            search: { workspace: id, team: undefined },
          })
        }}
        renderRepositoryLink={(ownerId, row, outside) => (
          <Link
            className="underline"
            key={row.id}
            to="/repositories/$ownerId/$repositoryId"
            params={{ ownerId, repositoryId: row.id }}
            search={{ workspace: outside ? undefined : ownerId, team: undefined }}
          >
            {outside ? (
              <session.Address
                subject={session.account.id}
                target={{ kind: 'Repository', id: row.id, ownerId }}
              >
                {(address) => (address ? address.username + '/' + row.name : row.name)}
              </session.Address>
            ) : (
              row.name
            )}
          </Link>
        )}
        onRepositoryCreated={(ownerId, repositoryId) =>
          navigate({
            to: '/repositories/$ownerId/$repositoryId',
            params: { ownerId, repositoryId },
            search: { workspace: ownerId, team: undefined },
          })
        }
      />
    )
  if (line && groupId)
    return (
      <LineWork
        key={JSON.stringify([session.account.id, line, groupId])}
        action={line}
        subject={session.account.id}
        groupId={groupId}
      />
    )
  return <HomeContent workspace={workspace} team={team} />
}

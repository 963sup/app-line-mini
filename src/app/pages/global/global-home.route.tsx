import { lazy } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

const HomeContent = lazy(() => import('./global-home-content.view'))

const Management = lazy(() => import('./global-line-management.view'))
const workActions = [
  'bindings',
  'unbind',
  'progress',
  'report',
  'deliver',
  'check',
  'accept',
] as const
function isWork(value: ManagementAction): value is (typeof workActions)[number] {
  return workActions.some((v) => v === value)
}
const Work = lazy(() => import('./global-line-work.view'))
const actions = [
  ...workActions,
  'new-organization',
  'new-enterprise',
  'organizations',
  'enterprises',
  'organization-team',
  'enterprise-team',
  'new-repository',
  'repositories',
  'bind',
  'bind-project',
] as const
type ManagementAction = (typeof actions)[number]
export const Route = createFileRoute('/_mini-app/home')({
  validateSearch: (raw): { line?: ManagementAction; groupId?: string } => {
    const line = actions.find((action) => action === raw.line)
    const groupId =
      (workActions.some((v) => v === line) ||
        line === 'bind' ||
        line === 'bind-project' ||
        line === 'new-repository') &&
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
  if (!session) return null

  if (line && isWork(line))
    return groupId ? (
      <Work
        key={JSON.stringify([session.account.id, line, groupId])}
        action={line}
        subject={session.account.id}
        groupId={groupId}
      />
    ) : (
      <HomeContent workspace={workspace} team={team} />
    )
  if (line)
    return (
      <Management
        key={JSON.stringify([session.account.id, line, groupId])}
        action={line}
        groupId={groupId}
      />
    )
  return <HomeContent workspace={workspace} team={team} />
}

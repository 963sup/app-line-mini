import { Navigate, createFileRoute, notFound } from '@tanstack/react-router'
import { parseUsername } from '../../../../contexts/governance/contracts/organization-client.api'
import { parseResourceNumber } from '../../../../contexts/collaboration/contracts/project-client.api'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import { useUsernameAddress } from '../../features/account/username/account-username.entry'
import { NotFoundPage } from '../pages-not-found.page'
import { failureText } from '../../feedback/feedback-failure-text.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

export const Route = createFileRoute('/_mini-app/orgs/$username/projects/$projectNumber')({
  beforeLoad: ({ params }) => {
    if (!parseUsername(params.username) || !parseResourceNumber(params.projectNumber))
      throw notFound()
  },
  component: Page,
})
function Page() {
  const session = useMiniAppContext()
  return session ? <ProjectAddress subject={session.account.id} /> : null
}
function ProjectAddress({ subject }: { subject: string }) {
  const { username, projectNumber } = Route.useParams()
  const query = useUsernameAddress(subject, username)
  if (query.isPending) return <p role="status">{m.loading()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const result = query.data
  if (!('target' in result) || result.target.kind !== 'Organization')
    return <NotFoundPage announce />
  return (
    <Navigate
      replace
      to="/projects/$ownerId/$projectNumber"
      params={{ ownerId: result.target.id, projectNumber }}
      search={{ workspace: result.target.id }}
      mask={{
        to: '/orgs/$username/projects/$projectNumber',
        params: { username: result.username, projectNumber },
        unmaskOnReload: true,
      }}
    />
  )
}

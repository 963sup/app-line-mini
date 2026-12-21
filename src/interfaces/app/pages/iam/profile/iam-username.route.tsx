import {
  PublicAccountSummary,
  loadNamedTitle,
} from '../../../features/account/public-summary/account-public-summary.entry'
import { NotFoundPage } from '../../pages-not-found.page'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Link, Navigate, createFileRoute, notFound } from '@tanstack/react-router'
import { parseUsername } from '../../../../../contexts/governance/contracts/organization-client.api'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'
import { useUsernameAddress } from '../../../features/account/username/account-username.entry'
import { PublicProfile } from '../../../features/account/public-profile/account-public-profile.entry'
import { failureText } from '../../../feedback/feedback-failure-text.model'

export const Route = createFileRoute('/_mini-app/$username')({
  validateSearch: (raw: Record<string, unknown>): { tab?: 'followers' | 'following' } =>
    raw.tab === 'followers' || raw.tab === 'following' ? { tab: raw.tab } : {},
  beforeLoad: ({ params }) => {
    if (!parseUsername(params.username)) throw notFound()
  },
  loader: ({ params, abortController }) => loadNamedTitle(params, abortController.signal),
  component: UsernameRoute,
})

function UsernameRoute() {
  const session = useMiniAppContext()
  const title = Route.useLoaderData()
  return session ? <Address subject={session.account.id} /> : <PublicAccountSummary title={title} />
}

function Address({ subject }: { subject: string }) {
  const title = Route.useLoaderData()
  const { username } = Route.useParams()
  const { tab } = Route.useSearch()
  const query = useUsernameAddress(subject, username)
  if (query.isPending) return <p role="status">{m.loading()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const result = query.data
  if (result.status !== 'current' && result.status !== 'redirect')
    return title ? <PublicAccountSummary title={title} /> : <NotFoundPage announce />
  const { target } = result
  if (result.status === 'redirect')
    return (
      <Navigate
        to="/$username"
        replace
        params={{ username: result.username }}
        search={{
          workspace: undefined,
          team: undefined,
          tab: target.kind === 'User' ? tab : undefined,
        }}
        hash=""
      />
    )
  return (
    <>
      <h1>{result.username}</h1>
      {target.kind === 'Organization' ? (
        <Link
          to="/organizations/$organizationId"
          params={{ organizationId: target.id }}
          search={{ workspace: target.id, team: undefined }}
        >
          {m.organization()}
        </Link>
      ) : (
        <PublicProfile
          subject={subject}
          profileId={target.id}
          tab={tab}
          renderPerson={(person) => (
            <Link to="/profile/$accountId" params={{ accountId: person.id }}>
              {person.displayName}
            </Link>
          )}
          renderTab={(list) => (
            <Link to="/$username" params={{ username }} search={{ tab: list }}>
              {list === 'following' ? m.following_list() : m.followers()}
            </Link>
          )}
        />
      )}
    </>
  )
}

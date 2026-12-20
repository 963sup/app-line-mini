import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { profileRepositoryLinks } from './iam-profile-repository-navigation.view'
import { Link, createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { isAccountId } from '../../../../../contexts/governance/contracts/organization-client.api'

import { lazy } from 'react'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

const AccountProfilePage = lazy(async () => ({
  default: (await import('./iam-account-profile.page')).AccountProfilePage,
}))

export const Route = createFileRoute('/_mini-app/profile/$accountId')({
  beforeLoad: ({ params, search }) => {
    if (!isAccountId(params.accountId)) throw notFound()
    if (search.tab && !['overview', 'stars', 'followers', 'following'].includes(search.tab))
      throw redirect({
        to: '/profile/$accountId',
        params,
        search: { workspace: search.workspace, team: search.team },
        replace: true,
      })
  },
  component: RoutePage,
})

function RoutePage() {
  const { accountId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const session = useMiniAppContext()
  if (!session) return null

  return (
    <AccountProfilePage
      accountId={accountId}
      tab={search.tab}
      overviewLinks={profileRepositoryLinks}
      gistsLink={
        <Link to="/gists" search={{ owner: accountId }}>
          {msg.gists()}
        </Link>
      }
      overviewLink={
        <Link
          to="/profile/$accountId"
          params={{ accountId }}
          search={{ workspace: search.workspace, team: search.team, tab: 'overview' }}
          aria-current={!search.tab || search.tab === 'overview' ? 'page' : undefined}
        >
          {msg.overview_nav()}
        </Link>
      }
      starsLink={
        <Link
          to="/profile/$accountId"
          params={{ accountId }}
          search={{ workspace: search.workspace, team: search.team, tab: 'stars' }}
        >
          {msg.stars()}
        </Link>
      }
      stars={{
        filters: search,
        onFilter: (key, value) =>
          void navigate({
            search: (previous) => ({ ...previous, [key]: value || undefined }),
            replace: key === 'term',
            resetScroll: false,
          }),
        renderLink: (repo) => (
          <RepositoryLink params={{ ownerId: repo.ownerId, repositoryId: repo.id }}>
            {repo.ownerId} / {repo.name}
          </RepositoryLink>
        ),
      }}
      renderPerson={(actor, person) =>
        person.id === actor ? (
          <Link to="/profile">{person.displayName}</Link>
        ) : (
          <Link to="/profile/$accountId" params={{ accountId: person.id }}>
            {person.displayName}
          </Link>
        )
      }
      renderTab={(list) => (
        <Link
          to="/profile/$accountId"
          params={{ accountId }}
          search={{ workspace: search.workspace, team: search.team, tab: list }}
        >
          {list === 'following' ? msg.following_list() : msg.followers()}
        </Link>
      )}
    />
  )
}

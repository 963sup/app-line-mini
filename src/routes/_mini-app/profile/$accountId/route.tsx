import * as msg from '@/app/i18n/generated/messages.js'
import { profileRepositoryLinks } from '../-profile-repository-links'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { isAccountId } from '../../../../contexts/account/contracts/client'
import { AccountProfilePage } from '../../../../app/pages/profile/account-profile-page'

export const Route = createFileRoute('/_mini-app/profile/$accountId')({
  beforeLoad: ({ params }) => {
    if (!isAccountId(params.accountId)) throw notFound()
  },
  component: RoutePage,
})

function RoutePage() {
  const { accountId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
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
      starsLink={
        <Link to="/profile/$accountId" params={{ accountId }} search={{ tab: 'stars' }}>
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
          <Link
            to="/repositories/$ownerId/$repositoryId"
            params={{ ownerId: repo.ownerId, repositoryId: repo.id }}
          >
            {repo.ownerId} / {repo.name}
          </Link>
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
        <Link to="/profile/$accountId" params={{ accountId }} search={{ tab: list }}>
          {list === 'following' ? msg.following_list() : msg.followers()}
        </Link>
      )}
    />
  )
}

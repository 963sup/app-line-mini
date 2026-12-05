import { getRouteApi, Link } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { SignOutButton } from '../../contexts/iam/ui'
import { NotificationInbox } from '../../contexts/notification/ui'
import { ResourceSearch } from '../../contexts/explore/ui'
import { ProfileStars, ProfileRepositories } from '../../contexts/repository/ui'
import { PersonalProfile, PublicProfile, publicProfileKey } from '../../contexts/account/ui'
import { useWorkspace } from './-workspace-context'
import { featureLinks } from './-feature-links'

const Route = getRouteApi('/_workspace/')
export default function WorkspaceHome() {
  const session = useWorkspace()
  return session && <Home {...session} />
}
function Home({ account, refreshSession, selected }: NonNullable<ReturnType<typeof useWorkspace>>) {
  const { workspace, team, view, profile, tab, term, scoped } = Route.useSearch()
  const title =
    view === 'profile'
      ? 'Profile'
      : (featureLinks.find((link) => link.view === view)?.label ?? '首頁')
  const client = useQueryClient()
  const navigate = Route.useNavigate()
  return (
    <>
      <h1 className="my-5 text-2xl font-semibold">{title}</h1>
      {view === 'profile' && (profile || tab === 'following' || tab === 'followers') ? (
        <PublicProfile
          key={profile ?? account.id}
          subject={account.id}
          profileId={profile ?? account.id}
          tab={tab === 'following' || tab === 'followers' ? tab : undefined}
          renderPerson={(person) => (
            <Link to="/" search={{ view: 'profile', profile: person.id }}>
              {person.displayName}
            </Link>
          )}
          renderTab={(list) => (
            <Link to="/" search={{ view: 'profile', profile: profile ?? account.id, tab: list }}>
              {list === 'following' ? 'Following' : 'Followers'}
            </Link>
          )}
        />
      ) : view === 'profile' ? (
        <div className="grid max-w-5xl gap-8 md:grid-cols-[14rem_minmax(0,1fr)]">
          <PersonalProfile
            account={account}
            onNameChange={() => {
              refreshSession()
              void client.invalidateQueries({ queryKey: publicProfileKey(account.id) })
            }}
          />
          <div className="grid content-start gap-3">
            <nav aria-label="個人資源" className="flex flex-wrap gap-4">
              <Link to="/" search={{ view: 'profile', profile: account.id }}>
                我的公開個人檔案
              </Link>
              <Link to="/" search={{ view: 'profile' }}>
                Repositories
              </Link>
              <Link to="/" search={{ view: 'profile', tab: 'stars' }}>
                Stars
              </Link>
              <Link to="/" search={{ workspace, team, view: 'profile', tab: 'settings' }}>
                Settings
              </Link>
            </nav>
            {tab === 'settings' ? (
              <section aria-label="個人設定" className="min-w-0 rounded-lg border p-3">
                <h2 className="font-semibold">帳戶設定</h2>
                <SignOutButton />
              </section>
            ) : tab === 'stars' ? (
              <ProfileStars
                subject={account.id}
                renderLink={(repo) => (
                  <Link
                    to="/repositories/$ownerId/$repositoryId"
                    params={{ ownerId: repo.ownerId, repositoryId: repo.id }}
                  >
                    {repo.name}
                  </Link>
                )}
              />
            ) : (
              <section aria-label="個人 Repositories" className="min-w-0 rounded-lg border p-3">
                <ProfileRepositories
                  subject={account.id}
                  renderLink={(repo) => (
                    <Link
                      to="/repositories/$ownerId/$repositoryId"
                      params={{ ownerId: account.id, repositoryId: repo.id }}
                    >
                      {repo.name}
                    </Link>
                  )}
                />
              </section>
            )}
          </div>
        </div>
      ) : view === 'dashboard' ? (
        <dl className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <div className="rounded-lg border p-4">
            <dt>登入帳戶</dt>
            <dd className="mt-2 font-semibold">{account.displayName}</dd>
          </div>
          <div className="rounded-lg border p-4">
            <dt>工作區類型</dt>
            <dd className="mt-2 font-semibold">
              {selected
                ? { User: '個人帳戶', Enterprise: '企業', Organization: '組織' }[selected.kind]
                : '尚未取得'}
            </dd>
          </div>
        </dl>
      ) : view === 'explore' ? (
        <ResourceSearch
          subject={account.id}
          workspace={workspace ?? account.id}
          term={term ?? ''}
          scoped={scoped === true}
          onSearch={(term, scoped) =>
            void navigate({
              search: (previous) => ({
                ...previous,
                term: term || undefined,
                scoped: scoped || undefined,
              }),
            })
          }
          renderHit={(hit) =>
            hit.kind === 'organization' ? (
              <Link to="/" search={{ workspace: hit.id }}>
                {hit.title}
              </Link>
            ) : hit.kind === 'account' ? (
                <Link to="/" search={{ workspace, team, view: 'profile', profile: hit.id }}>
                  {hit.title}
                </Link>
              ) : hit.kind === 'repository' ? (
              <Link
                to="/repositories/$ownerId/$repositoryId"
                params={{ ownerId: hit.ownerId, repositoryId: hit.id }}
              >
                {hit.title}
              </Link>
            ) : (
              <Link
                to="/projects/$ownerId/$projectNumber"
                params={{ ownerId: hit.ownerId, projectNumber: String(hit.number) }}
              >
                {hit.title}
              </Link>
            )
          }
        />
      ) : view === 'notifications' ? (
        <NotificationInbox
          subject={account.id}
          renderSource={(notice) => (
            <Link
              to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
              params={{
                ownerId: notice.ownerId,
                repositoryId: notice.repositoryId,
                issueNumber: String(notice.number),
              }}
            >
              #{notice.number} {notice.title}
            </Link>
          )}
        />
      ) : (
        <Link to="/" search={{ workspace, team, view: 'dashboard' }} className="underline">
          查看工作區儀表板
        </Link>
      )}
    </>
  )
}

import { lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  createFileRoute,
  retainSearchParams,
  Link,
  Outlet,
  useMatch,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import { parseAccountSelectionSearch } from '../../contexts/account/contracts/client'
import {
  MiniAppEntry,
  MiniAppEntryPending,
  type MiniAppNavigationLinks,
  type AccountMenuLinks,
} from '../../app/layouts/mini-app/mini-app-entry'

export const Route = createFileRoute('/_mini-app')({
  validateSearch: (raw): { workspace?: string; team?: string } => {
    const { workspace, team } = parseAccountSelectionSearch(raw)
    return { workspace, team }
  },
  search: { middlewares: [retainSearchParams(['workspace', 'team'])] },
  component: RoutePage,
})

const QuickSearchRoute = lazy(() => import('./-quick-search'))

function RoutePage() {
  const router = useRouter()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const containerId = useRouterState({
    select: ({ matches }) => {
      const params = matches.at(-1)?.params
      if (params && 'organizationId' in params) return params.organizationId
      if (params && 'enterpriseId' in params) return params.enterpriseId
      return undefined
    },
  })
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const detail = useMatch({
    from: '/_mini-app/projects/$ownerId/$projectNumber',
    shouldThrow: false,
  })?.params
  const selection = {
    workspace: containerId ?? search.workspace,
    team: containerId && containerId !== search.workspace ? undefined : search.team,
  }
  const features = {
    home: '/home',
    dashboard: '/dashboard',
    explore: '/explore',
    feed: '/feed',
  } as const
  const financeRoutes = {
    ledger: '/tools/finance-ledger',
    applications: '/tools/finance-applications',
    approvals: '/tools/finance-approvals',
    reconciliation: '/tools/finance-reconciliation',
    budget: '/tools/finance-budget',
  } as const
  function feature(to: (typeof features)[keyof typeof features]) {
    return {
      render: (
        <Link to={to} search={selection} activeOptions={{ exact: true, includeSearch: false }} />
      ),
      active: pathname === to,
    }
  }
  function browse(section: 'issues' | 'repositories' | 'projects' | 'discussions') {
    return {
      render: (
        <Link
          to="/browse/$section"
          params={{ section }}
          search={selection}
          activeOptions={{ exact: true, includeSearch: false }}
        />
      ),
      active: pathname === '/browse/' + section,
    }
  }
  function appLink(to: (typeof financeRoutes)[keyof typeof financeRoutes]) {
    return {
      render: <Link to={to} activeOptions={{ exact: true, includeSearch: false }} />,
      active: pathname === to,
    }
  }
  const navigation: MiniAppNavigationLinks = {
    features: {
      home: feature(features.home),
      dashboard: feature(features.dashboard),
      explore: feature(features.explore),
      feed: feature(features.feed),
      issues: browse('issues'),
      repositories: browse('repositories'),
      projects: browse('projects'),
      discussions: browse('discussions'),
      points: { render: <Link to="/points" search={selection} />, active: pathname === '/points' },
    },
    // Finance routes retain their own navigation active state.
    finance: {
      ledger: appLink(financeRoutes.ledger),
      applications: appLink(financeRoutes.applications),
      approvals: appLink(financeRoutes.approvals),
      reconciliation: appLink(financeRoutes.reconciliation),
      budget: appLink(financeRoutes.budget),
    },
    tools: {
      render: <Link to="/tools" search={selection} activeOptions={{ exact: true }} />,
      active:
        (pathname === '/tools' || pathname.startsWith('/tools/') || pathname === '/reminders') &&
        !Object.values(financeRoutes).some((route) => pathname === route),
    },
    projects: (ownerId) => ({
      detail,
      listLink: <Link to="/projects/$ownerId" params={{ ownerId }} />,
      renderProject: (number, title) => (
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId, projectNumber: String(number) }}
        >
          {title}
        </Link>
      ),
      openProject: (number) =>
        navigate({
          to: '/projects/$ownerId/$projectNumber',
          params: { ownerId, projectNumber: String(number) },
        }),
    }),
    repositories: (ownerId) => ({
      listLink: <Link to="/repositories/$ownerId" params={{ ownerId }} />,
      renderLink: (repositoryId) => (
        <Link to="/repositories/$ownerId/$repositoryId" params={{ ownerId, repositoryId }} />
      ),
      openRepository: (repositoryId) =>
        navigate({ to: '/repositories/$ownerId/$repositoryId', params: { ownerId, repositoryId } }),
    }),
  }
  function accountMenu(ownerId: string): AccountMenuLinks {
    const activeProps = { className: 'font-semibold' }
    return {
      stars: <Link to="/profile" search={{ ...selection, tab: 'stars' }} />,
      gists: <Link to="/gists" />,
      points: <Link to="/points" />,
      sponsors: <Link to="/sponsors" />,
      profile: (
        <Link
          to="/profile"
          search={{ ...selection, tab: undefined }}
          activeOptions={{ exact: true, explicitUndefined: true }}
          activeProps={activeProps}
        />
      ),
      settings: (
        <Link
          to="/profile"
          search={{ ...selection, tab: 'settings' }}
          activeOptions={{ exact: true }}
          activeProps={activeProps}
        />
      ),
      organization: (organizationId) => (
        <Link
          to="/organizations/$organizationId"
          params={{ organizationId }}
          search={{ workspace: organizationId, team: undefined }}
          activeOptions={{ explicitUndefined: true }}
          activeProps={activeProps}
        />
      ),
      enterprise: (enterpriseId) => (
        <Link
          to="/enterprises/$enterpriseId"
          params={{ enterpriseId }}
          search={{ workspace: enterpriseId, team: undefined }}
          activeOptions={{ explicitUndefined: true }}
          activeProps={activeProps}
        />
      ),
      repositories: (
        <Link
          to="/repositories/$ownerId"
          params={{ ownerId }}
          activeOptions={{ includeSearch: false }}
          activeProps={activeProps}
        />
      ),
    }
  }
  const onIdentityChange = useCallback(() => {
    void router.invalidate()
  }, [router])
  const selectAccount = useCallback(
    (id: string, team?: string, replace = false) => {
      void navigate({
        to: '/home',
        search: (previous) => ({ ...previous, workspace: id, team }),
        replace,
      })
    },
    [navigate],
  )
  return (
    <MiniAppEntry
      onIdentityChange={onIdentityChange}
      destination={EntryDestination}
      selectedAccountId={selection.workspace}
      selectedTeamId={selection.team}
      navigation={navigation}
      headerLinks={(ownerId) => ({
        pathname,
        home:
          pathname === '/home' || pathname === '/' ? undefined : (
            <Link to="/home" search={selection} />
          ),
        renderSearch: (subject, finalFocus, onDismiss) => (
          <QuickSearchRoute
            subject={subject}
            selection={selection}
            finalFocus={finalFocus}
            onDismiss={onDismiss}
          />
        ),
        notifications: <Link to="/notifications" search={selection} />,
        createRepository: ownerId ? (
          <Link to="/repositories/$ownerId" params={{ ownerId }} search={{ create: true }} />
        ) : undefined,
        createProject: ownerId ? (
          <Link to="/projects/$ownerId" params={{ ownerId }} search={{ create: true }} />
        ) : undefined,
      })}
      accountMenu={accountMenu}
      selectAccount={selectAccount}
    >
      <Outlet />
    </MiniAppEntry>
  )
}

/** Resolve the hydrated, SDK-restored URL before activating the authenticated shell.
 * Keep the gate mounted across ordinary SPA navigation to preserve the session and query client.
 */
function EntryDestination({ children }: { children: ReactNode }) {
  const router = useRouter()
  const location = useRouterState({ select: (state) => state.location.href })
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [ready, setReady] = useState(false)
  const resolving = useRef(false)
  useEffect(() => {
    // The router may publish its next location before history commits. Do not
    // start the shell or repeat the initial navigation until it settles.
    if (!ready && resolving.current) return
    const url = new URL(ready ? location : window.location.href, window.location.origin)
    let changed = false
    const params = url.searchParams
    // A primary LIFF redirect is owned by the SDK, not application navigation.
    if (params.has('liff.state')) return
    const selection = parseAccountSelectionSearch(router.options.parseSearch(url.search))
    for (const key of ['workspace', 'team'] as const) {
      if (params.has(key) && selection[key] === undefined) {
        params.delete(key)
        changed = true
      }
    }
    if (url.pathname === '/') {
      const view = params.get('view')
      if (view === 'dashboard' || view === 'notifications' || view === 'profile') {
        url.pathname = '/' + view
        params.delete('view')
      } else url.pathname = '/home'
      changed = true
    }
    const href = url.pathname + url.search + url.hash
    if (changed || (!ready && url.pathname !== pathname)) {
      resolving.current = true
      void router.navigate({ href, replace: true }).then(() => setReady(true))
      return
    }
    setReady(true)
  }, [router, location, pathname, ready])
  return ready && pathname !== '/' ? children : <MiniAppEntryPending />
}

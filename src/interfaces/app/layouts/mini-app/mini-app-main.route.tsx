import { teamLocation } from './mini-app-team-navigation-entry.view'
import { lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Link,
  Outlet,
  createFileRoute,
  retainSearchParams,
  useMatch,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import {
  isEnterpriseId,
  isOrganizationId,
  parseAccountSelectionSearch,
} from '../../../../contexts/governance/contracts/organization-client.api'

import { MiniAppEntry, MiniAppEntryPending } from './mini-app-entry.view'
import type { AccountMenuLinks, MiniAppNavigationLinks } from './mini-app-entry.view'

/** Search state shared by the Mini App routes. */
type MiniAppSearch = { workspace?: string; team?: string }

export const Route = createFileRoute('/_mini-app')({
  // Do not hold the loading indicator once the client can start LIFF.
  pendingMinMs: 0,
  validateSearch: (raw): MiniAppSearch => {
    const { workspace, team } = parseAccountSelectionSearch(raw)
    return { workspace, team }
  },
  search: { middlewares: [retainSearchParams<MiniAppSearch>(['workspace', 'team'])] },
  component: RoutePage,
})

const QuickSearchRoute = lazy(() => import('./mini-app-quick-search-navigation.view'))

function RoutePage() {
  const router = useRouter()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const containerId = useRouterState({
    select: ({ matches }) => {
      const params = matches.at(-1)?.params
      if (
        params &&
        'ownerId' in params &&
        typeof params.ownerId === 'string' &&
        (isOrganizationId(params.ownerId) || isEnterpriseId(params.ownerId))
      )
        return params.ownerId
      if (params && 'organizationId' in params) return params.organizationId
      if (params && 'enterpriseId' in params) return params.enterpriseId
      return undefined
    },
  })
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const wallet = useMatch({ from: '/_mini-app/points', shouldThrow: false })?.search
  const detail = useMatch({
    from: '/_mini-app/projects/$ownerId/$projectNumber',
    shouldThrow: false,
  })?.params
  const selection = {
    workspace: containerId ?? search.workspace,
    team: containerId && containerId !== search.workspace ? undefined : search.team,
  }
  const financeRoutes = {
    ledger: '/finance/ledger',
    applications: '/finance/applications',
    approvals: '/finance/approvals',
    reconciliation: '/finance/reconciliation',
    budget: '/finance/budget',
  } as const
  function feature(to: '/home' | '/dashboard' | '/explore' | '/feed') {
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
      render: (
        <Link to={to} search={selection} activeOptions={{ exact: true, includeSearch: false }} />
      ),
      active: pathname === to,
    }
  }
  const navigation: MiniAppNavigationLinks = {
    features: {
      home: feature('/home'),
      dashboard: feature('/dashboard'),
      explore: feature('/explore'),
      feed: feature('/feed'),
      issues: browse('issues'),
      repositories: browse('repositories'),
      projects: browse('projects'),
      discussions: browse('discussions'),
    },
    // Finance routes retain their own navigation active state.
    finance: {
      ledger: appLink(financeRoutes.ledger),
      applications: appLink(financeRoutes.applications),
      approvals: appLink(financeRoutes.approvals),
      reconciliation: appLink(financeRoutes.reconciliation),
      budget: appLink(financeRoutes.budget),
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
      openRepository: (repositoryId) =>
        navigate({
          to: '/repositories/$ownerId/$repositoryId',
          params: { ownerId, repositoryId },
          search: selection,
        }),
    }),
  }
  function accountMenu(ownerId: string): AccountMenuLinks {
    const activeProps = { className: 'font-semibold' }
    return {
      stars: <Link to="/profile" search={{ ...selection, tab: 'stars' }} />,
      gists: <Link to="/gists" />,
      sponsors: <Link to="/sponsors" />,
      profile: (
        <Link
          to="/profile"
          search={{ ...selection, tab: undefined }}
          activeOptions={{ exact: true, explicitUndefined: true }}
          activeProps={activeProps}
        />
      ),
      settings: isOrganizationId(ownerId) ? (
        <Link
          to="/organizations/$organizationId"
          params={{ organizationId: ownerId }}
          search={{ workspace: ownerId, section: 'settings' }}
        />
      ) : isEnterpriseId(ownerId) ? (
        <Link
          to="/enterprises/$enterpriseId"
          params={{ enterpriseId: ownerId }}
          search={{ workspace: ownerId, section: 'settings' }}
        />
      ) : (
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
      if (!replace && team?.startsWith(id + '/')) {
        void navigate({
          ...teamLocation(id, team.slice(id.length + 1)),
          search: { workspace: id, team },
        })
        return
      }
      if (!replace && !team && pathname.startsWith('/browse/')) {
        void navigate({ search: (previous) => ({ ...previous, workspace: id, team: undefined }) })
        return
      }
      if (
        !team &&
        !replace &&
        (pathname === '/profile' || /^\/(organizations|enterprises)\/[^/]+\/?$/.test(pathname))
      ) {
        const destination = { workspace: id, team: undefined }
        if (isOrganizationId(id))
          void navigate({
            to: '/organizations/$organizationId',
            params: { organizationId: id },
            search: destination,
          })
        else if (isEnterpriseId(id))
          void navigate({
            to: '/enterprises/$enterpriseId',
            params: { enterpriseId: id },
            search: destination,
          })
        else void navigate({ to: '/profile', search: destination })
        return
      }
      void navigate({
        to: '/home',
        search: (previous) => ({ ...previous, workspace: id, team }),
        replace,
      })
    },
    [navigate, pathname],
  )
  return (
    <MiniAppEntry
      onIdentityChange={onIdentityChange}
      destination={EntryDestination}
      resourceOwnerRoute={
        pathname.startsWith('/repositories/') || pathname.startsWith('/projects/')
      }
      selectedAccountId={selection.workspace}
      selectedTeamId={selection.team}
      navigation={navigation}
      headerLinks={(ownerId) => ({
        pathname,
        wallet,
        personalPoints: (subject, enterprise) => (
          <Link to="/points" search={{ workspace: subject, team: undefined, enterprise }} />
        ),
        workspacePoints: <Link to="/points" search={selection} />,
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

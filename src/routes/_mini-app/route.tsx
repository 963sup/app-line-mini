import { useCallback } from 'react'
import {
  createFileRoute,
  redirect,
  retainSearchParams,
  Link,
  Outlet,
  useMatch,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import { parseAccountSelectionSearch } from '../../contexts/account/contracts/client'
import {
  WorkspaceEntry,
  type WorkspaceNavigationLinks,
  type AccountMenuLinks,
} from '../../app/layouts/workspace/workspace-entry'

export const Route = createFileRoute('/_mini-app')({
  validateSearch: (raw): { workspace?: string; team?: string } => {
    const { workspace, team } = parseAccountSelectionSearch(raw)
    return { workspace, team }
  },
  search: { middlewares: [retainSearchParams(['workspace', 'team'])] },
  beforeLoad: ({ location, search }) => {
    const params = new URLSearchParams(location.searchStr)
    let changed = false
    for (const key of ['workspace', 'team'] as const) {
      if (params.has(key) && search[key] === undefined) {
        params.delete(key)
        changed = true
      }
    }
    if (changed) {
      const query = params.toString()
      throw redirect({
        href:
          location.pathname +
          (query ? '?' + query : '') +
          (location.hash ? '#' + location.hash : ''),
        replace: true,
      })
    }
  },
  component: RoutePage,
})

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
    home: '/',
    dashboard: '/dashboard',
    explore: '/explore',
    search: '/search',
    notifications: '/notifications',
    feed: '/feed',
  } as const
  const personal = {
    schedule: '/tools/calendar',
    tasks: '/tools/tasks',
    reminders: '/reminders',
    announcements: '/tools/announcements',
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
  function appLink(to: (typeof personal)[keyof typeof personal]) {
    return {
      render: <Link to={to} activeOptions={{ exact: true, includeSearch: false }} />,
      active: pathname === to,
    }
  }
  const navigation: WorkspaceNavigationLinks = {
    features: {
      home: feature(features.home),
      dashboard: feature(features.dashboard),
      explore: feature(features.explore),
      search: feature(features.search),
      notifications: feature(features.notifications),
      feed: feature(features.feed),
      issues: browse('issues'),
      repositories: browse('repositories'),
      projects: browse('projects'),
      discussions: browse('discussions'),
      schedule: appLink(personal.schedule),
      tasks: appLink(personal.tasks),
      reminders: appLink(personal.reminders),
      announcements: appLink(personal.announcements),
      points: { render: <Link to="/points" search={selection} />, active: pathname === '/points' },
    },
    // Finance routes share the personal navigation active-state policy.
    finance: {
      ledger: appLink(personal.ledger),
      applications: appLink(personal.applications),
      approvals: appLink(personal.approvals),
      reconciliation: appLink(personal.reconciliation),
      budget: appLink(personal.budget),
    },
    tools: {
      render: <Link to="/tools" search={selection} activeOptions={{ exact: true }} />,
      active:
        (pathname === '/tools' || pathname.startsWith('/tools/')) &&
        !Object.values(personal).some((route) => pathname === route),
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
      status: <Link to="/profile" search={{ ...selection, status: true }} />,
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
  const section = pathname.split('/').filter(Boolean)
  const label =
    financeLabels[pathname] ??
    (section[0] === 'browse' ? browseLabels[section[1]] : pageLabels[section[0]]) ??
    '工作區'

  const onIdentityChange = useCallback(() => {
    void router.invalidate()
  }, [router])
  const selectAccount = useCallback(
    (id: string, team?: string, replace = false) => {
      void navigate({
        to: '/',
        search: (previous) => ({ ...previous, workspace: id, team }),
        replace,
      })
    },
    [navigate],
  )
  return (
    <WorkspaceEntry
      onIdentityChange={onIdentityChange}
      selectedAccountId={selection.workspace}
      selectedTeamId={selection.team}
      navigation={navigation}
      headerLinks={(ownerId) => ({
        label: pathname === '/' ? '首頁' : label,
        home: pathname === '/' ? undefined : <Link to="/" search={selection} />,
        search: (
          <Link
            to="/search"
            search={pathname === '/search' ? true : selection}
            hash="search-input"
            onClick={() => {
              if (pathname === '/search') document.getElementById('search-input')?.focus()
            }}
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
      onSearch={() => {
        if (pathname === '/search') document.getElementById('search-input')?.focus()
        else void navigate({ to: '/search', search: selection, hash: 'search-input' })
      }}
      accountMenu={accountMenu}
      selectAccount={selectAccount}
    >
      <Outlet />
    </WorkspaceEntry>
  )
}

/** Labels for the five independent Finance destinations. */
const financeLabels: Record<string, string> = {
  '/tools/finance-ledger': '帳表',
  '/tools/finance-applications': '申請',
  '/tools/finance-approvals': '審批',
  '/tools/finance-reconciliation': '對帳',
  '/tools/finance-budget': '預算',
}

const browseLabels: Record<string, string> = {
  issues: 'All issues',
  repositories: 'All repositories',
  projects: 'All Projects',
  discussions: 'All Discussions',
}

const pageLabels: Record<string, string> = {
  dashboard: '儀表板',
  explore: 'Explore',
  search: 'Search',
  notifications: 'Notifications',
  feed: 'Feed',
  reminders: '提醒',
  profile: 'Profile',
  repositories: 'Repositories',
  projects: 'Projects',
  organizations: 'Organizations',
  enterprises: 'Enterprises',
  tools: '業務工具',
  'rich-menu': 'LINE 選單',
  gists: 'Gists',
  points: 'Points',
  sponsors: 'Sponsors',
}

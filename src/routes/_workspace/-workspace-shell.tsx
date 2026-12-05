import { Fragment, useState, useCallback } from 'react'
import { getRouteApi, Link, Outlet, useRouterState, useSearch } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CloudSun, LayoutTemplate, MapPin, Ruler, ScanLine } from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '../../shadcn/components/ui/sidebar'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent, DropdownMenuSeparator,
} from '../../shadcn/components/ui/dropdown-menu'
import { SignOutButton } from '../../contexts/iam/ui'
import { WorkspaceLayout } from '../../layouts/workspace-layout'
import { SidebarAccount, WorkspaceSwitcher, useAccountDirectory } from '../../contexts/account/ui'
import type { MiniAppAccount } from '../../contexts/iam/ui'
import { SidebarProjects } from '../../contexts/project/ui'
import { RepositoryDirectory, SidebarRepositories } from '../../contexts/repository/ui'
import { WorkspaceContext } from './-workspace-context'
import { featureLinks } from './-feature-links'

const Route = getRouteApi('/_workspace')
type ShellProps = { account: MiniAppAccount; refreshSession: () => void }

export default function WorkspaceShell(props: ShellProps) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } }),
  )
  return (
    <QueryClientProvider client={client}>
      <RepositoryDirectory subject={props.account.id}>
        <WorkspaceSidebar {...props} />
      </RepositoryDirectory>
    </QueryClientProvider>
  )
}

function WorkspaceSidebar({ account, refreshSession }: ShellProps) {
  const search = Route.useSearch()
  const containerId = useRouterState({
    select: ({ matches }) => {
      const params = matches.at(-1)?.params
      if (params && 'organizationId' in params) return params.organizationId
      if (params && 'enterpriseId' in params) return params.enterpriseId
      return undefined
    },
  })
  const workspace = containerId ?? search.workspace
  const team = containerId && containerId !== search.workspace ? undefined : search.team
  const view = useSearch({ strict: false }).view
  const home = useRouterState({ select: (state) => state.location.pathname === '/' })
  const directory = useAccountDirectory(account.id, workspace)
  const selected =
    !directory.isPlaceholderData && directory.data?.state === 'ready'
      ? directory.data.selected
      : undefined
  const ownerId = selected && selected.kind !== 'Enterprise' ? selected.id : undefined
  const resourceOwners =
    directory.data?.state === 'ready'
      ? directory.data.accounts.filter((account) => account.kind !== 'Enterprise')
      : []
  const navigate = Route.useNavigate()
  const selectAccount = useCallback(
    (id: string, team?: string, replace = false) => {
      void navigate({
        to: '/',
        search: (previous) => ({
          ...previous,
          workspace: id,
          team,
        }),
        replace,
      })
    },
    [navigate],
  )
  return (
    <WorkspaceContext.Provider value={{ account, refreshSession, resourceOwners, selected, directory }}>
      <WorkspaceLayout
        header={
          <WorkspaceSwitcher
            directory={directory}
            subject={account.id}
            workspace={workspace}
            team={team}
            onSelect={selectAccount}
          />
        }
        navigation={
          <>
            <SidebarGroup aria-label="Features">
              <SidebarGroupLabel>Features</SidebarGroupLabel>
              <SidebarMenu>
                {featureLinks.map(({ view: target, label, Icon }) => (
                  <SidebarMenuItem key={label}>
                    <SidebarMenuButton
                      isActive={home && view === target}
                      tooltip={label}
                      render={
                        <Link
                          to="/"
                          search={{ workspace, team, view: target }}
                          activeOptions={{ exact: true, explicitUndefined: true }}
                        />
                      }
                    >
                      <Icon />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
            {ownerId && (
              <Fragment key={ownerId}>
                <SidebarProjects subject={account.id} ownerId={ownerId} />
                <SidebarRepositories
                  subject={account.id}
                  renderLink={(id) => (
                    <Link
                      to="/repositories/$ownerId/$repositoryId"
                      params={{ ownerId, repositoryId: id }}
                    />
                  )}
                  ownerId={ownerId}
                />
              </Fragment>
            )}
            <SidebarGroup>
              <SidebarGroupLabel>Tools</SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton render={<Link to="/tools/geolocation" />} tooltip="定位">
                    <MapPin />
                    <span>定位</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton render={<Link to="/tools/recognition" />} tooltip="辨識">
                    <ScanLine />
                    <span>辨識</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton render={<Link to="/tools/templates" />} tooltip="模板">
                    <LayoutTemplate />
                    <span>模板</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton render={<Link to="/tools/climate" />} tooltip="氣象">
                    <CloudSun />
                    <span>氣象</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton render={<Link to="/tools/distance" />} tooltip="測距">
                    <Ruler />
                    <span>測距</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </>
        }
        footer={
          <SidebarAccount
            account={account}
            renderMenu={(content) => (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="Account menu"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-sidebar-accent"
                >
                  {content}
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start">
                  <DropdownMenuItem render={<Link to="/" search={{ workspace, team, view: 'profile' }} />}>
                    Your profile
                  </DropdownMenuItem>
                  {(['Organization', 'Enterprise'] as const).map((kind) => {
                    const accounts = directory.isPlaceholderData || directory.data?.state !== 'ready'
                      ? []
                      : directory.data.accounts.filter((entry) => entry.kind === kind)
                    const label = kind === 'Organization' ? 'organizations' : 'enterprises'
                    return (
                      <DropdownMenuSub key={kind}>
                        <DropdownMenuSubTrigger>Your {label}</DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          {accounts.length === 0 ? (
                            <DropdownMenuItem disabled>No {label}</DropdownMenuItem>
                          ) : accounts.map((entry) => (
                            <DropdownMenuItem
                              key={entry.id}
                              render={kind === 'Organization' ? (
                                <Link to="/organizations/$organizationId"
                                  params={{ organizationId: entry.id }}
                                  search={{ workspace: entry.id, team: undefined }} />
                              ) : (
                                <Link to="/enterprises/$enterpriseId"
                                  params={{ enterpriseId: entry.id }}
                                  search={{ workspace: entry.id, team: undefined }} />
                              )}
                            >
                              {entry.name}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    )
                  })}
                  <DropdownMenuItem render={<Link to="/repositories/$ownerId" params={{ ownerId: account.id }} />}>
                    Your repositories
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link to="/projects/$ownerId" params={{ ownerId: account.id }} />}>
                    Your projects
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem render={<Link to="/" search={{ workspace, team, view: 'profile', tab: 'settings' }} />}>
                    Settings
                  </DropdownMenuItem>
                  <SignOutButton menu />
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          />
        }
      >
        <Outlet />
      </WorkspaceLayout>
    </WorkspaceContext.Provider>
  )
}

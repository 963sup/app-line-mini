import { RepositoryLink } from './mini-app-address-navigation.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy } from 'react'
import type { ComponentProps, ReactElement } from 'react'
import type { AccountDirectoryEntry } from '../../../../contexts/governance/contracts/organization-client.api'

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '../../../shadcn/components/ui/collapsible'
import { SidebarRepositories } from '../../features/repository/repository/repository-main.entry'
import {
  Calculator,
  ChartBar,
  ChevronDown,
  CircleDot,
  ClipboardCheck,
  Compass,
  FileText,
  FolderGit2,
  House,
  LayoutDashboard,
  MessageSquare,
  PanelsTopLeft,
  Receipt,
  Rss,
  Wallet,
} from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarSeparator,
} from '../../../shadcn/components/ui/sidebar'

const SidebarProjects = lazy(async () => ({
  default: (await import('../../features/project/project/project-main.entry')).SidebarProjects,
}))

const homeLinks = [
  { id: 'issues', label: m.all_issues, Icon: CircleDot },
  { id: 'repositories', label: m.all_repositories, Icon: FolderGit2 },
  { id: 'projects', label: m.all_projects, Icon: PanelsTopLeft },
  { id: 'discussions', label: m.all_discussions, Icon: MessageSquare },
] as const

const dashboardLinks = [
  { id: 'explore', label: m.explore, Icon: Compass },
  { id: 'feed', label: m.feed, Icon: Rss },
] as const

const featureLinks = [
  { id: 'home', label: m.home, Icon: House, children: homeLinks },
  { id: 'dashboard', label: m.dashboard, Icon: LayoutDashboard, children: dashboardLinks },
] as const

type NavLink = { render: ReactElement; active: boolean }
export interface MiniAppNavigationLinks {
  features: Record<
    (typeof featureLinks | typeof homeLinks | typeof dashboardLinks)[number]['id'],
    NavLink
  >
  finance: Record<'ledger' | 'applications' | 'approvals' | 'reconciliation' | 'budget', NavLink>
  projects: (
    ownerId: string,
  ) => Pick<
    ComponentProps<typeof SidebarProjects>,
    'detail' | 'listLink' | 'renderProject' | 'openProject'
  >
  repositories: (
    ownerId: string,
  ) => Pick<ComponentProps<typeof SidebarRepositories>, 'listLink' | 'openRepository'>
}

/** Finance disclosure defaults open on any child route, including mobile remounts. */
function FinanceNavigation({ links }: { links: MiniAppNavigationLinks['finance'] }) {
  const active = Object.values(links).some((link) => link.active)
  return (
    <Collapsible key={String(active)} defaultOpen={active} render={<SidebarMenuItem />}>
      <CollapsibleTrigger
        render={<SidebarMenuButton tooltip={m.finance()} className="group/finance" />}
      >
        <Wallet />
        <span>{m.finance()}</span>
        <ChevronDown className="ml-auto -rotate-90 group-aria-expanded/finance:rotate-0" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {(
            [
              { id: 'ledger', label: m.ledger, Icon: ChartBar },
              { id: 'applications', label: m.applications, Icon: FileText },
              { id: 'approvals', label: m.approvals, Icon: ClipboardCheck },
              { id: 'reconciliation', label: m.reconciliation, Icon: Receipt },
              { id: 'budget', label: m.budget, Icon: Calculator },
            ] as const
          ).map(({ id, label, Icon }) => (
            <SidebarMenuSubItem key={id}>
              <SidebarMenuSubButton isActive={links[id].active} render={links[id].render}>
                <Icon />
                <span>{label()}</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** Renders Mini App navigation without owning source business state. */
export function Navigation({
  subject,
  selected,
  links,
}: {
  subject: string
  selected?: AccountDirectoryEntry
  links: MiniAppNavigationLinks
}) {
  const ownerId = selected && selected.kind !== 'Enterprise' ? selected.id : undefined
  return (
    <>
      <SidebarGroup role="group" aria-label={m.features()}>
        <SidebarGroupLabel>{m.workspace()}</SidebarGroupLabel>
        <SidebarMenu>
          {featureLinks.map(({ id, label, Icon, children }) => (
            <SidebarMenuItem key={id}>
              <SidebarMenuButton
                isActive={links.features[id].active}
                tooltip={label()}
                render={links.features[id].render}
              >
                <Icon />
                <span>{label()}</span>
              </SidebarMenuButton>

              <SidebarMenuSub>
                {children.map(({ id: child, label: childLabel, Icon: ChildIcon }) => (
                  <SidebarMenuSubItem key={child}>
                    <SidebarMenuSubButton
                      isActive={links.features[child].active}
                      render={links.features[child].render}
                    >
                      <ChildIcon />
                      <span>{childLabel()}</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        <SidebarSeparator className="mx-0 my-1" />
        <SidebarGroupLabel>{m.resources()}</SidebarGroupLabel>
        <SidebarMenu>
          <FinanceNavigation links={links.finance} />
        </SidebarMenu>
      </SidebarGroup>
      {ownerId && selected && (
        <div key={ownerId} className="contents">
          <Suspense fallback={null}>
            <SidebarProjects
              subject={subject}
              ownerId={ownerId}
              ownerName={selected.name}
              {...links.projects(ownerId)}
            />
          </Suspense>
          <Suspense fallback={null}>
            <SidebarRepositories
              ownerName={selected.name}
              subject={subject}
              ownerId={ownerId}
              {...links.repositories(ownerId)}
              renderLink={(repositoryId) => <RepositoryLink params={{ ownerId, repositoryId }} />}
            />
          </Suspense>
        </div>
      )}
    </>
  )
}

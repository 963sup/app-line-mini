import * as m from '@/app/i18n/generated/messages.js'
import { lazy, Suspense, type ComponentProps, type ReactElement } from 'react'
import type { AccountDirectoryEntry } from '../../../contexts/account/contracts/client'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '../../../shadcn/components/ui/collapsible'
import { SidebarRepositories } from '../../features/repository/repository'
import {
  LayoutGrid,
  ListChecks,
  CalendarDays,
  Megaphone,
  Receipt,
  AlarmClock,
  ChevronDown,
  Wallet,
  ClipboardCheck,
  ChartBar,
  FileText,
  Calculator,
  Coins,
} from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarSeparator,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from '../../../shadcn/components/ui/sidebar'
import {
  Bell,
  CircleDot,
  Compass,
  FolderGit2,
  House,
  LayoutDashboard,
  MessageSquare,
  Rss,
  Search,
  PanelsTopLeft,
} from 'lucide-react'
const SidebarProjects = lazy(async () => ({
  default: (await import('../../features/project/project')).SidebarProjects,
}))

const featureLinks = [
  { id: 'home', label: m.home, Icon: House },
  { id: 'dashboard', label: m.dashboard, Icon: LayoutDashboard },
  { id: 'explore', label: m.explore, Icon: Compass },
  { id: 'search', label: m.search, Icon: Search },
  { id: 'notifications', label: m.notifications, Icon: Bell },
  { id: 'feed', label: m.feed, Icon: Rss },
] as const

const resourceLinks = [
  { id: 'issues', label: m.all_issues, Icon: CircleDot },
  { id: 'repositories', label: m.all_repositories, Icon: FolderGit2 },
  { id: 'projects', label: m.all_projects, Icon: PanelsTopLeft },
  { id: 'discussions', label: m.all_discussions, Icon: MessageSquare },
  { id: 'schedule', label: m.schedule, Icon: CalendarDays },
  { id: 'tasks', label: m.tasks, Icon: ListChecks },
  { id: 'reminders', label: m.reminders, Icon: AlarmClock },
  { id: 'announcements', label: m.announcements, Icon: Megaphone },
  { id: 'points', label: m.points, Icon: Coins },
] as const

type NavLink = { render: ReactElement; active: boolean }
export interface WorkspaceNavigationLinks {
  features: Record<(typeof featureLinks | typeof resourceLinks)[number]['id'], NavLink>
  finance: Record<'ledger' | 'applications' | 'approvals' | 'reconciliation' | 'budget', NavLink>
  tools: NavLink
  projects: (
    ownerId: string,
  ) => Pick<
    ComponentProps<typeof SidebarProjects>,
    'detail' | 'listLink' | 'renderProject' | 'openProject'
  >
  repositories: (
    ownerId: string,
  ) => Pick<
    ComponentProps<typeof SidebarRepositories>,
    'renderLink' | 'listLink' | 'openRepository'
  >
}

/** Finance disclosure defaults open on any child route, including mobile remounts. */
function FinanceNavigation({ links }: { links: WorkspaceNavigationLinks['finance'] }) {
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

/** Renders workspace navigation without owning source business state. */
export function Navigation({
  subject,
  selected,
  links,
}: {
  subject: string
  selected?: AccountDirectoryEntry
  links: WorkspaceNavigationLinks
}) {
  const ownerId = selected && selected.kind !== 'Enterprise' ? selected.id : undefined
  return (
    <>
      <SidebarGroup role="group" aria-label={m.features()}>
        {[
          { id: 'workspace', label: m.workspace(), entries: featureLinks },
          { id: 'resources', label: m.resources(), entries: resourceLinks },
        ].map(({ id, label, entries }, index) => (
          <div key={id}>
            {index > 0 && <SidebarSeparator className="mx-0 my-1" />}
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarMenu>
              {entries.map(({ id, label, Icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    isActive={links.features[id].active}
                    tooltip={label()}
                    render={links.features[id].render}
                  >
                    <Icon />
                    <span>{label()}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {index === 1 && <FinanceNavigation links={links.finance} />}
            </SidebarMenu>
          </div>
        ))}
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
            />
          </Suspense>
        </div>
      )}
      <SidebarGroup role="group" aria-label={m.tools()}>
        <SidebarGroupLabel>{m.tools()}</SidebarGroupLabel>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={links.tools.active}
              render={links.tools.render}
              tooltip={m.business_tools()}
            >
              <LayoutGrid />
              <span>{m.business_tools()}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </>
  )
}

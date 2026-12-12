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
  { id: 'home', label: '首頁', Icon: House },
  { id: 'dashboard', label: '儀表板', Icon: LayoutDashboard },
  { id: 'explore', label: 'Explore', Icon: Compass },
  { id: 'search', label: 'Search', Icon: Search },
  { id: 'notifications', label: 'Notifications', Icon: Bell },
  { id: 'feed', label: 'Feed', Icon: Rss },
] as const

const resourceLinks = [
  { id: 'issues', label: 'All issues', Icon: CircleDot },
  { id: 'repositories', label: 'All repositories', Icon: FolderGit2 },
  { id: 'projects', label: 'All Projects', Icon: PanelsTopLeft },
  { id: 'discussions', label: 'All Discussions', Icon: MessageSquare },
  { id: 'schedule', label: '行程', Icon: CalendarDays },
  { id: 'tasks', label: '待辦', Icon: ListChecks },
  { id: 'reminders', label: '提醒', Icon: AlarmClock },
  { id: 'announcements', label: '公告', Icon: Megaphone },
  { id: 'points', label: 'Points', Icon: Coins },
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
        render={<SidebarMenuButton tooltip="Finance" className="group/finance" />}
      >
        <Wallet />
        <span>Finance</span>
        <ChevronDown className="ml-auto -rotate-90 group-aria-expanded/finance:rotate-0" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {(
            [
              { id: 'ledger', label: '帳表', Icon: ChartBar },
              { id: 'applications', label: '申請', Icon: FileText },
              { id: 'approvals', label: '審批', Icon: ClipboardCheck },
              { id: 'reconciliation', label: '對帳', Icon: Receipt },
              { id: 'budget', label: '預算', Icon: Calculator },
            ] as const
          ).map(({ id, label, Icon }) => (
            <SidebarMenuSubItem key={id}>
              <SidebarMenuSubButton isActive={links[id].active} render={links[id].render}>
                <Icon />
                <span>{label}</span>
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
      <SidebarGroup role="group" aria-label="Features">
        {[
          { label: '工作區', entries: featureLinks },
          { label: '資源', entries: resourceLinks },
        ].map(({ label, entries }, index) => (
          <div key={label}>
            {index > 0 && <SidebarSeparator className="mx-0 my-1" />}
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarMenu>
              {entries.map(({ id, label, Icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    isActive={links.features[id].active}
                    tooltip={label}
                    render={links.features[id].render}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {label === '資源' && <FinanceNavigation links={links.finance} />}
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
      <SidebarGroup role="group" aria-label="Tools">
        <SidebarGroupLabel>Tools</SidebarGroupLabel>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={links.tools.active}
              render={links.tools.render}
              tooltip="業務工具"
            >
              <LayoutGrid />
              <span>業務工具</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </>
  )
}

import { lazy, Suspense, type ComponentProps, type ReactElement } from 'react'
import type { AccountDirectoryEntry } from '../../../contexts/account/contracts/client'
import { SidebarRepositories } from '../../features/repository/repository'
import {
  LayoutGrid,
  ListChecks,
  CalendarDays,
  FileInput,
  Paperclip,
  History,
  Megaphone,
  Receipt,
  AlarmClock,
  CloudSun,
  LayoutTemplate,
  MapPin,
  Ruler,
  ScanLine,
} from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarSeparator,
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
  { id: 'announcements', label: '公告', Icon: Megaphone },
  { id: 'expenses', label: '核銷', Icon: Receipt },
] as const

const toolLinks = [
  { id: 'catalog', label: '業務工具', Icon: LayoutGrid },
  { id: 'attachments', label: '群組附件', Icon: Paperclip },
  { id: 'chatImport', label: '聊天匯入', Icon: FileInput },
  { id: 'timeline', label: '時間軸', Icon: History },
  { id: 'reminders', label: '提醒', Icon: AlarmClock },

  { id: 'geolocation', label: '定位', Icon: MapPin },
  { id: 'recognition', label: '辨識', Icon: ScanLine },
  { id: 'templates', label: '模板', Icon: LayoutTemplate },
  { id: 'climate', label: '氣象', Icon: CloudSun },
  { id: 'distance', label: '測距', Icon: Ruler },
] as const

type NavLink = { render: ReactElement; active: boolean }
export interface WorkspaceNavigationLinks {
  features: Record<(typeof featureLinks | typeof resourceLinks)[number]['id'], NavLink>
  tools: Record<(typeof toolLinks)[number]['id'], NavLink>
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
            </SidebarMenu>
          </div>
        ))}
      </SidebarGroup>
      {ownerId && selected && (
        <Suspense key={ownerId} fallback={null}>
          <SidebarProjects
            subject={subject}
            ownerId={ownerId}
            ownerName={selected.name}
            {...links.projects(ownerId)}
          />
          <SidebarRepositories
            ownerName={selected.name}
            subject={subject}
            ownerId={ownerId}
            {...links.repositories(ownerId)}
          />
        </Suspense>
      )}
      <SidebarGroup>
        <SidebarGroupLabel>Tools</SidebarGroupLabel>
        <SidebarMenu>
          {toolLinks.map(({ id, label, Icon }) => (
            <SidebarMenuItem key={id}>
              <SidebarMenuButton
                isActive={links.tools[id].active}
                render={links.tools[id].render}
                tooltip={label}
              >
                <Icon />
                <span>{label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </>
  )
}

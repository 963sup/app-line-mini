import * as m from '@/app/i18n/generated/messages.js'
import { Suspense, useEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'
import { createHotkeyChordHandler } from '@tanstack/react-hotkeys'
import { Bell, Plus, Search } from 'lucide-react'
import { Button } from '@/shadcn/components/ui/button'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shadcn/components/ui/breadcrumb'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shadcn/components/ui/dropdown-menu'

export type MiniAppHeaderLinks = {
  /** Open the signed-in holder’s ledger regardless of the active workspace. */
  personalPoints: (subject: string, enterprise?: string) => ReactElement
  workspacePoints: ReactElement
  wallet?: { enterprise?: string; legacy?: string; organization?: string }
  pathname: string
  home?: ReactElement
  renderSearch: (
    subject: string,
    finalFocus: RefObject<HTMLElement | null>,
    onDismiss: () => void,
  ) => ReactNode
  notifications: ReactElement
  createRepository?: ReactElement
  createProject?: ReactElement
}

export function MiniAppBreadcrumb({
  pathname,
  home,
}: Pick<MiniAppHeaderLinks, 'pathname' | 'home'>) {
  const section = pathname.split('/').filter(Boolean)
  const label =
    pathname === '/' || pathname === '/home'
      ? m.home()
      : (destinationLabels[pathname]?.() ??
        (section[0] === 'browse' ? browseLabels[section[1]] : pageLabels[section[0]])?.() ??
        m.workspace())
  return (
    <Breadcrumb aria-label={m.breadcrumb()}>
      <BreadcrumbList className="flex-nowrap">
        {home && (
          <>
            <BreadcrumbItem className="hidden sm:inline-flex">
              <BreadcrumbLink render={home}>{m.home()}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden sm:block" />
          </>
        )}
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">{label}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

export function MiniAppHeaderActions({
  subject,
  pathname,
  renderSearch,
  notifications,
  createRepository,
  createProject,
}: Omit<MiniAppHeaderLinks, 'home'> & { subject: string }) {
  const [open, setOpen] = useState(false)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // Keep platform and IME matching local to the mounted shell for its single shortcut.
    const search = createHotkeyChordHandler('Mod+K', () => {
      if (pathname === '/search' && !open) document.getElementById('search-input')?.focus()
      else setOpen(true)
    })
    document.addEventListener('keydown', search)
    return () => document.removeEventListener('keydown', search)
  }, [pathname, open])
  return (
    <>
      <Button
        ref={searchTrigger}
        variant="outline"
        size="sm"
        aria-label={m.search_workspace()}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Search data-icon="inline-start" />
        <span className="hidden sm:inline">{m.search_button()}</span>
      </Button>
      {open && (
        <Suspense
          fallback={
            <span role="status" className="sr-only">
              {m.loading()}
            </span>
          }
        >
          {renderSearch(subject, searchTrigger, () => {
            setOpen(false)
          })}
        </Suspense>
      )}
      {(createRepository || createProject) && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="icon-sm" aria-label={m.create_resource()} />}
          >
            <Plus />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              {createRepository && (
                <DropdownMenuItem render={createRepository}>
                  {m.create_repository()}
                </DropdownMenuItem>
              )}
              {createProject && (
                <DropdownMenuItem render={createProject}>{m.create_project()}</DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Button
        nativeButton={false}
        variant="outline"
        size="icon-sm"
        aria-label={m.notification_inbox()}
        render={notifications}
      >
        <Bell />
      </Button>
    </>
  )
}

/** Independent pages sharing the same route prefix. */
const destinationLabels: Partial<Record<string, () => string>> = {
  '/tools/calendar': m.schedule,
  '/tools/tasks': m.tasks,
  '/tools/announcements': m.announcements,
  '/tools/templates': m.issue_template,
  '/tools/geolocation': m.device_location,
  '/tools/chat-import': m.chat_history_import_preview,
  '/tools/finance-ledger': m.ledger,
  '/tools/finance-applications': m.applications,
  '/tools/finance-approvals': m.approvals,
  '/tools/finance-reconciliation': m.reconciliation,
  '/tools/finance-budget': m.budget,
}

const browseLabels: Partial<Record<string, () => string>> = {
  issues: m.all_issues,
  repositories: m.all_repositories,
  projects: m.all_projects,
  discussions: m.all_discussions,
}

const pageLabels: Partial<Record<string, () => string>> = {
  dashboard: m.dashboard,
  explore: m.explore,
  search: m.search,
  notifications: m.notifications,
  feed: m.feed,
  reminders: m.reminders,
  profile: m.profile,
  repositories: m.repositories,
  projects: m.projects_nav,
  organizations: m.organizations,
  enterprises: m.enterprises,

  'rich-menu': m.line_menu_nav,
  gists: m.gists,
  points: m.points,
  sponsors: m.sponsors,
}

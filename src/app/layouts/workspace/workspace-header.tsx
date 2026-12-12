import * as m from '@/app/i18n/generated/messages.js'
import type { ReactElement } from 'react'
import { useHotkey } from '@tanstack/react-hotkeys'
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

export type WorkspaceHeaderLinks = {
  label: string
  home?: ReactElement
  search: ReactElement
  notifications: ReactElement
  createRepository?: ReactElement
  createProject?: ReactElement
}

export function WorkspaceBreadcrumb({ label, home }: Pick<WorkspaceHeaderLinks, 'label' | 'home'>) {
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

export function WorkspaceHeaderActions({
  search,
  notifications,
  createRepository,
  createProject,
  onSearch,
}: Omit<WorkspaceHeaderLinks, 'label' | 'home'> & { onSearch: () => void }) {
  useHotkey('Mod+K', onSearch)
  return (
    <>
      <Button
        nativeButton={false}
        variant="outline"
        size="sm"
        aria-label={m.search_workspace()}
        render={search}
      >
        <Search data-icon="inline-start" />
        <span className="hidden sm:inline">{m.search_button()}</span>
      </Button>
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

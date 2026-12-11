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
    <Breadcrumb aria-label="所在位置">
      <BreadcrumbList className="flex-nowrap">
        {home && (
          <>
            <BreadcrumbItem className="hidden sm:inline-flex">
              <BreadcrumbLink render={home}>首頁</BreadcrumbLink>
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
        aria-label="搜尋工作區"
        render={search}
      >
        <Search data-icon="inline-start" />
        <span className="hidden sm:inline">搜尋</span>
      </Button>
      {(createRepository || createProject) && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="icon-sm" aria-label="建立資源" />}
          >
            <Plus />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              {createRepository && (
                <DropdownMenuItem render={createRepository}>建立程式庫</DropdownMenuItem>
              )}
              {createProject && (
                <DropdownMenuItem render={createProject}>建立專案</DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Button
        nativeButton={false}
        variant="outline"
        size="icon-sm"
        aria-label="通知收件匣"
        render={notifications}
      >
        <Bell />
      </Button>
    </>
  )
}

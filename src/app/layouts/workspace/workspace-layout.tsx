import type { ReactNode } from 'react'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarProvider,
  SidebarRail,
  useSidebar,
  SidebarTrigger,
} from '../../../shadcn/components/ui/sidebar'

import './workspace-layout.css'

interface WorkspaceLayoutProps {
  header: ReactNode
  navigation: ReactNode
  footer: ReactNode
  children: ReactNode
}

export function WorkspaceLayout(props: WorkspaceLayoutProps) {
  return (
    <SidebarProvider>
      <WorkspaceFrame {...props} />
    </SidebarProvider>
  )
}

function WorkspaceFrame({ header, navigation, footer, children }: WorkspaceLayoutProps) {
  const { isMobile, setOpenMobile } = useSidebar()
  return (
    <>
      <Sidebar className="border-r-0">
        <div
          className="contents"
          onClick={(event) => {
            if (
              isMobile &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.shiftKey &&
              !event.altKey &&
              event.target instanceof Element &&
              event.target.closest('a[href]')
            )
              setOpenMobile(false)
          }}
        >
          <SidebarHeader>{header}</SidebarHeader>
          <SidebarContent>{navigation}</SidebarContent>
          {footer}
        </div>
        <SidebarRail />
      </Sidebar>
      <div className="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-8">
        <SidebarTrigger aria-label="切換側欄" />
        <div className="mini-app-content grid min-w-0 grid-cols-1 gap-5 pt-4">{children}</div>
      </div>
    </>
  )
}

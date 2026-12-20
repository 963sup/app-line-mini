import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '../../../shadcn/components/ui/sidebar'

import './mini-app-layout.css'

interface MiniAppLayoutProps {
  accountSwitcher: ReactNode
  breadcrumb: ReactNode
  actions: ReactNode
  navigation: ReactNode
  children: ReactNode
}

export function MiniAppLayout(props: MiniAppLayoutProps) {
  return (
    <SidebarProvider className="flex-col">
      <MiniAppFrame {...props} />
    </SidebarProvider>
  )
}

function MiniAppFrame({
  accountSwitcher,
  breadcrumb,
  actions,
  navigation,
  children,
}: MiniAppLayoutProps) {
  const { isMobile, setOpenMobile } = useSidebar()
  return (
    <>
      <header className="mini-app-header sticky top-0 z-20 flex min-w-0 items-center gap-2 border-b bg-background px-3 sm:px-4">
        <SidebarTrigger aria-label={m.toggle_sidebar()} />
        <div className="min-w-0 flex-1">{breadcrumb}</div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">{actions}</div>
      </header>
      <div className="flex min-w-0 flex-1">
        <Sidebar
          className="mini-app-sidebar border-r-0"
          mobileTitle={m.sidebar_nav()}
          mobileDescription={m.sidebar_description()}
        >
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
            <SidebarHeader>{accountSwitcher}</SidebarHeader>
            <SidebarContent>{navigation}</SidebarContent>
          </div>
          <SidebarRail aria-label={m.sidebar_rail()} title={m.sidebar_rail()} />
        </Sidebar>
        <div className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
          <div className="mini-app-content mx-auto grid min-w-0 max-w-7xl grid-cols-1 gap-5">
            {children}
          </div>
        </div>
      </div>
    </>
  )
}

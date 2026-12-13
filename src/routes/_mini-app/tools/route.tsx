import * as m from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link, Outlet, useRouterState } from '@tanstack/react-router'
import { ToolsLayout } from '../../../app/layouts/tools/tools-layout'

export const Route = createFileRoute('/_mini-app/tools')({
  component: ToolsRoute,
})

function ToolsRoute() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isCatalog = pathname === '/tools' || pathname === '/tools/'
  return (
    <ToolsLayout
      backLink={
        !isCatalog && (
          <Link to="/tools" className="text-sm underline">
            {m.all_business_tools()}
          </Link>
        )
      }
    >
      <Outlet />
    </ToolsLayout>
  )
}

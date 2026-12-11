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
            所有業務工具
          </Link>
        )
      }
    >
      <Outlet />
    </ToolsLayout>
  )
}

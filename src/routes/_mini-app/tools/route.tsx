import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { ToolsLayout } from '../../../app/layouts/tools/tools-layout'

export const Route = createFileRoute('/_mini-app/tools')({
  component: () => (
    <ToolsLayout
      backLink={
        <Link to="/" className="text-sm underline">
          返回首頁
        </Link>
      }
    >
      <Outlet />
    </ToolsLayout>
  ),
})

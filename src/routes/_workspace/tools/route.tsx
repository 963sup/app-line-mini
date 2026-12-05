import { createFileRoute, Link, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/_workspace/tools')({ component: ToolsRoute })

function ToolsRoute() {
  return (
    <section className="mx-auto grid max-w-2xl gap-4 p-6">
      <Link to="/" className="text-sm underline">
        返回工作區
      </Link>
      <Outlet />
    </section>
  )
}

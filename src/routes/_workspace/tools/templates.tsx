import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/_workspace/tools/templates')({ component: TemplatesTool })

function TemplatesTool() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">模板</h1>
      <Link to="/rich-menu" className="underline">
        LINE Rich Menu 設計器
      </Link>
    </section>
  )
}

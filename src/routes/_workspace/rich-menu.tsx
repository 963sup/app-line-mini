import { createFileRoute, Link } from '@tanstack/react-router'
import { RichMenuEditor } from '../../integrations/line/messaging/rich-menu/ui'

export const Route = createFileRoute('/_workspace/rich-menu')({ component: RichMenuPage })

function RichMenuPage() {
  return (
    <section className="mx-auto grid max-w-3xl gap-4 p-4">
      <Link to="/" className="underline">
        返回側欄
      </Link>
      <RichMenuEditor />
    </section>
  )
}

import { createFileRoute, Link } from '@tanstack/react-router'
import { RichMenuPage } from '../../../app/pages/tools/rich-menu-page'

export const Route = createFileRoute('/_mini-app/rich-menu')({ component: RoutePage })

function RoutePage() {
  return (
    <RichMenuPage
      backLink={
        <Link to="/tools" className="underline">
          返回業務工具
        </Link>
      }
    />
  )
}

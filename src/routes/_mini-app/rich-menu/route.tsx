import * as m from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link } from '@tanstack/react-router'
import { RichMenuPage } from '../../../app/pages/tools/rich-menu-page'

export const Route = createFileRoute('/_mini-app/rich-menu')({ component: RoutePage })

function RoutePage() {
  return (
    <RichMenuPage
      backLink={
        <Link to="/tools" className="underline">
          {m.back_business_tools()}
        </Link>
      }
    />
  )
}

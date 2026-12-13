import * as m from '@/app/i18n/generated/messages.js'
import type { ComponentProps } from 'react'
import { CollaborationOverview } from '../../widgets/workspace'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function DashboardPage(
  overview: Omit<ComponentProps<typeof CollaborationOverview>, 'subject'>,
) {
  const session = useMiniAppContext()
  if (!session) return null
  return (
    <>
      <header className="grid gap-2">
        <h1>{m.dashboard()}</h1>
        <p className="text-muted-foreground">{m.dashboard_description()}</p>
      </header>
      <CollaborationOverview {...overview} subject={session.account.id} />
    </>
  )
}

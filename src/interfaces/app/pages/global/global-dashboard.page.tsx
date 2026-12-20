import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ComponentProps } from 'react'
import { CollaborationOverview } from '../../widgets/collaboration/collaboration-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

export function DashboardPage(
  overview: Omit<ComponentProps<typeof CollaborationOverview>, 'subject' | 'organization'>,
) {
  const session = useMiniAppContext()
  if (!session) return null
  return (
    <>
      <header className="grid gap-2">
        <h1>{m.dashboard()}</h1>
        <p className="text-muted-foreground">{m.dashboard_description()}</p>
      </header>
      <CollaborationOverview
        key={session.account.id}
        {...overview}
        subject={session.account.id}
        organization={
          !session.directory?.isPlaceholderData &&
          !session.directory?.isError &&
          session.selected?.kind === 'Organization'
            ? session.selected
            : undefined
        }
      />
    </>
  )
}

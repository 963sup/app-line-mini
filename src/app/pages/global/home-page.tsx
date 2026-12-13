import * as m from '@/app/i18n/generated/messages.js'
import { lazy, Suspense, type ReactNode } from 'react'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card'
import { failureText } from '@/app/feedback/failure-text'

const ConversationTimeline = lazy(async () => ({
  default: (await import('../../features/conversation/conversation')).ConversationTools,
}))

export function HomePage({
  repositoriesLink,
  projectsLink,
  starsLink,
  toolsLink,
  dailyLinks,
}: {
  repositoriesLink: (ownerId: string) => ReactNode
  projectsLink: (ownerId: string) => ReactNode
  starsLink: ReactNode
  toolsLink: ReactNode
  dailyLinks: ReactNode
}) {
  const session = useMiniAppContext()
  if (!session) return null
  const { account, directory, selected } = session
  const ownerId = selected?.kind !== 'Enterprise' ? selected?.id : undefined
  return (
    <>
      <header className="grid gap-2">
        <h1>{m.home()}</h1>
        <p className="text-muted-foreground">{m.welcome_back({ name: account.displayName })}</p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{m.current_workspace()}</CardTitle>
            {selected && <CardDescription>{selected.name}</CardDescription>}
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {directory?.isError ? (
              <p role="alert">{failureText(directory.error)}</p>
            ) : ownerId ? (
              <>
                {repositoriesLink(ownerId)}
                {projectsLink(ownerId)}
              </>
            ) : selected ? (
              <p>{m.select_account_navigation()}</p>
            ) : (
              <p role="status">{m.loading_account()}</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{m.shortcuts()}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {dailyLinks}
            {starsLink}
            {toolsLink}
          </CardContent>
        </Card>
      </div>
      <Suspense fallback={<p role="status">{m.loading_timeline()}</p>}>
        <ConversationTimeline key={account.id} view="timeline" subject={account.id} />
      </Suspense>
    </>
  )
}

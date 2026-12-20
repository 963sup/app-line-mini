import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ComponentProps } from 'react'
import { BrowseResources } from '../../widgets/public-repositories/public-repositories-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

export function ExplorePage({
  renderHit,
}: Pick<ComponentProps<typeof BrowseResources>, 'renderHit'>) {
  const session = useMiniAppContext()
  if (!session) return null

  return (
    <>
      <header className="grid gap-2">
        <h1>{m.explore()}</h1>
        <p className="text-muted-foreground">{m.discover_public_repositories()}</p>
      </header>
      <BrowseResources subject={session.account.id} renderHit={renderHit} />
    </>
  )
}
